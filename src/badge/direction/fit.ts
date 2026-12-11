import {
  getInitialTier,
  getLineLang,
  getMaxTier,
  getTierMeasureParams,
  type CondenseMove,
  type CondenseState,
  type LineKey,
} from './text';
import { logSnapshot } from './debug';
import {
  lineBadgeHeight,
  nextSectionGap,
  stationLabelGap,
  defaultLetterSpacing,
  getSectionMaxWidthForLineId,
  type DirectionLayoutConstraintSnapshot,
} from './layout';
import { getLineIdWidth } from '../common/lineId';
import {
  measureNextLabelWidth,
  measureStationEnWidth,
  measureStationZhWidth,
  measureToLabelWidth,
} from './measure';

const directionLineKeys: LineKey[] = ['toZh', 'toEn', 'nextZh', 'nextEn'];

const directionSections = {
  to: ['toZh', 'toEn'] as const,
  next: ['nextZh', 'nextEn'] as const,
};

export type CondenseParams = {
  direction: 'l' | 'r';
  lineId: string;
  canvasWidth: number;
  toStation: { chName: string; enName: string };
  nextStation: { chName: string; enName: string };
};

export type CondenseResult = {
  tiers: CondenseState;
};

type DirectionCondenseNames = Record<LineKey, string>;

type DirectionCondenseCandidate = {
  move: CondenseMove;
  tiers: CondenseState;
  totalWidth: number;
};

const buildNames = (params: CondenseParams): DirectionCondenseNames => ({
  toZh: params.toStation.chName,
  toEn: params.toStation.enName,
  nextZh: params.nextStation.chName,
  nextEn: params.nextStation.enName,
});

const buildInitialTiers = (names: DirectionCondenseNames): CondenseState => ({
  toZh: getInitialTier(names.toZh, 'zh'),
  toEn: getInitialTier(names.toEn, 'en'),
  nextZh: getInitialTier(names.nextZh, 'zh'),
  nextEn: getInitialTier(names.nextEn, 'en'),
});

const getDefaultLetterSpacing = (key: LineKey) => defaultLetterSpacing[key];

const measureLineWidth = (key: LineKey, name: string, tier: number) => {
  const lang = getLineLang(key);
  const defaultLetterSpacing = getDefaultLetterSpacing(key);
  const { letterSpacing, scaleX } = getTierMeasureParams(defaultLetterSpacing, lang, tier);

  return lang === 'zh'
    ? measureStationZhWidth(name, letterSpacing, scaleX)
    : measureStationEnWidth(name, letterSpacing, scaleX);
};

const measureStationBlockWidth = (zhKey: LineKey, enKey: LineKey, names: DirectionCondenseNames, tiers: CondenseState) =>
  Math.max(measureLineWidth(zhKey, names[zhKey], tiers[zhKey]), measureLineWidth(enKey, names[enKey], tiers[enKey]));

export const measureSectionTotalWidth = (names: DirectionCondenseNames, tiers: CondenseState) => {
  const toLabelWidth = measureToLabelWidth();
  const nextLabelWidth = measureNextLabelWidth();
  const toStationWidth = measureStationBlockWidth('toZh', 'toEn', names, tiers);
  const nextStationWidth = measureStationBlockWidth('nextZh', 'nextEn', names, tiers);

  return (
    toLabelWidth +
    stationLabelGap +
    toStationWidth +
    nextLabelWidth +
    nextSectionGap +
    nextStationWidth
  );
};

const canAdvanceTier = (key: LineKey, tiers: CondenseState) =>
  tiers[key] < getMaxTier(getLineLang(key));

const applySingleMove = (tiers: CondenseState, key: LineKey): CondenseState | null => {
  if (!canAdvanceTier(key, tiers)) {
    return null;
  }

  return { ...tiers, [key]: tiers[key] + 1 };
};

const applyPairMove = (tiers: CondenseState, section: 'to' | 'next'): CondenseState | null => {
  const [zhKey, enKey] = directionSections[section];
  const nextTiers = { ...tiers };
  let changed = false;

  if (canAdvanceTier(zhKey, tiers)) {
    nextTiers[zhKey] = tiers[zhKey] + 1;
    changed = true;
  }

  if (canAdvanceTier(enKey, tiers)) {
    nextTiers[enKey] = tiers[enKey] + 1;
    changed = true;
  }

  return changed ? nextTiers : null;
};

const buildConstraints = (
  direction: 'l' | 'r',
  lineId: string,
  canvasWidth: number,
  totalWidth: number,
): DirectionLayoutConstraintSnapshot => {
  const maxTotalWidth = getSectionMaxWidthForLineId(direction, lineId, canvasWidth);

  return {
    maxTotalWidth,
    fits: totalWidth <= maxTotalWidth,
  };
};

const compareCandidates = (a: DirectionCondenseCandidate, b: DirectionCondenseCandidate) => {
  if (a.totalWidth !== b.totalWidth) {
    return a.totalWidth - b.totalWidth;
  }

  if (a.move.type !== b.move.type) {
    return a.move.type === 'single' ? -1 : 1;
  }

  if (a.move.type === 'single' && b.move.type === 'single') {
    return directionLineKeys.indexOf(a.move.key) - directionLineKeys.indexOf(b.move.key);
  }

  return 0;
};

const tryPairMoveCandidate = (
  names: DirectionCondenseNames,
  tiers: CondenseState,
  currentTotalWidth: number,
  section: 'to' | 'next',
): DirectionCondenseCandidate | null => {
  const [zhKey, enKey] = directionSections[section];
  const pairTiers = applyPairMove(tiers, section);

  if (!pairTiers) {
    return null;
  }

  const pairTotalWidth = measureSectionTotalWidth(names, pairTiers);

  if (pairTotalWidth >= currentTotalWidth) {
    return null;
  }

  const singleZhTiers = applySingleMove(tiers, zhKey);
  const singleEnTiers = applySingleMove(tiers, enKey);
  const singleZhWidth =
    singleZhTiers === null ? currentTotalWidth : measureSectionTotalWidth(names, singleZhTiers);
  const singleEnWidth =
    singleEnTiers === null ? currentTotalWidth : measureSectionTotalWidth(names, singleEnTiers);

  if (singleZhWidth >= currentTotalWidth && singleEnWidth >= currentTotalWidth) {
    return { move: { type: 'pair', section }, tiers: pairTiers, totalWidth: pairTotalWidth };
  }

  return null;
};

const enumerateCandidates = (
  names: DirectionCondenseNames,
  tiers: CondenseState,
  currentTotalWidth: number,
): DirectionCondenseCandidate[] => {
  const candidates: DirectionCondenseCandidate[] = [];

  for (const key of directionLineKeys) {
    const nextTiers = applySingleMove(tiers, key);

    if (!nextTiers) {
      continue;
    }

    const totalWidth = measureSectionTotalWidth(names, nextTiers);

    if (totalWidth < currentTotalWidth) {
      candidates.push({ move: { type: 'single', key }, tiers: nextTiers, totalWidth });
    }
  }

  for (const section of ['to', 'next'] as const) {
    const pairCandidate = tryPairMoveCandidate(names, tiers, currentTotalWidth, section);
    if (pairCandidate) {
      candidates.push(pairCandidate);
    }
  }

  return candidates;
};

export const resolveCondense = (params: CondenseParams): CondenseResult => {
  const names = buildNames(params);
  const initialTiers = buildInitialTiers(names);
  let tiers = initialTiers;
  let totalWidth = measureSectionTotalWidth(names, tiers);
  const maxTotalWidth = getSectionMaxWidthForLineId(
    params.direction,
    params.lineId,
    params.canvasWidth,
  );

  if (totalWidth === 0 || maxTotalWidth === 0) {
    return { tiers: initialTiers };
  }

  const greedySteps: Array<{ step: number; move: CondenseMove; totalWidth: number }> = [];
  let stoppedBecause: 'fits' | 'no-candidates' | 'no-improvement' = 'fits';

  if (totalWidth > maxTotalWidth) {
    let step = 0;

    while (totalWidth > maxTotalWidth) {
      const candidates = enumerateCandidates(names, tiers, totalWidth);

      if (candidates.length === 0) {
        stoppedBecause = 'no-candidates';
        break;
      }

      const sortedCandidates = [...candidates].sort(compareCandidates);
      const best = sortedCandidates[0];

      if (best.totalWidth >= totalWidth) {
        stoppedBecause = 'no-improvement';
        break;
      }

      tiers = best.tiers;
      totalWidth = best.totalWidth;
      step += 1;
      greedySteps.push({ step, move: best.move, totalWidth });

      if (totalWidth <= maxTotalWidth) {
        break;
      }
    }
  }

  const lineBadgeWidth = getLineIdWidth(params.lineId, lineBadgeHeight) ?? 0;
  const maxTiers = Object.fromEntries(
    directionLineKeys.map((key) => [key, getMaxTier(getLineLang(key))]),
  ) as Record<LineKey, number>;
  const lineWidths = Object.fromEntries(
    directionLineKeys.map((key) => [key, measureLineWidth(key, names[key], tiers[key])]),
  ) as Record<LineKey, number>;

  logSnapshot({
    direction: params.direction,
    lineBadgeWidth,
    names,
    totalWidth,
    constraints: buildConstraints(params.direction, params.lineId, params.canvasWidth, totalWidth),
    initialTiers,
    finalTiers: tiers,
    lineWidths,
    maxTiers,
    greedySteps,
    stoppedBecause,
  });

  return { tiers };
};


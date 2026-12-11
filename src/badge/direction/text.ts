import { scaleXTransform, type TextCondenseConfig } from '../common/text';

export type LineKey = 'toZh' | 'toEn' | 'nextZh' | 'nextEn';
export type CondenseState = Record<LineKey, number>;
export type CondenseMove =
  | { type: 'single'; key: LineKey }
  | { type: 'pair'; section: 'to' | 'next' };

type Lang = 'zh' | 'en';

const directionZhTierParams = [
  { letterSpacing: undefined as number | undefined, scaleX: 1 },
  { letterSpacing: 12, scaleX: 0.825 },
] as const;

const directionEnTierParams = [
  { letterSpacing: undefined as number | undefined, scaleX: 1 },
  { letterSpacing: 0, scaleX: 0.815 },
  { letterSpacing: 0, scaleX: 0.8 },
] as const;

export const getLineLang = (key: LineKey): Lang =>
  key === 'toZh' || key === 'nextZh' ? 'zh' : 'en';

export const getMaxTier = (lang: Lang): number =>
  lang === 'zh' ? directionZhTierParams.length - 1 : directionEnTierParams.length - 1;

export const getInitialTier = (name: string, lang: Lang): number => {
  if (lang === 'zh') {
    return name.length >= 7 ? 1 : 0;
  }

  if (name.length >= 26) {
    return 2;
  }

  if (name.length >= 23) {
    return 1;
  }

  return 0;
};

export const getTierMeasureParams = (
  defaultLetterSpacing: number,
  lang: Lang,
  tier: number,
): { letterSpacing: number; scaleX: number } => {
  const tierParams = lang === 'zh' ? directionZhTierParams : directionEnTierParams;
  const clampedTier = Math.min(Math.max(tier, 0), tierParams.length - 1);
  const { letterSpacing, scaleX } = tierParams[clampedTier];

  return {
    letterSpacing: letterSpacing ?? defaultLetterSpacing,
    scaleX,
  };
};

export const getStationCondenseFromTier = (
  defaultLetterSpacing: number,
  lang: Lang,
  tier: number,
): TextCondenseConfig => {
  const { letterSpacing, scaleX } = getTierMeasureParams(defaultLetterSpacing, lang, tier);

  return {
    letterSpacing,
    transform: scaleX === 1 ? undefined : scaleXTransform(scaleX),
  };
};

export const getZhCondense = (
  name: string,
  defaultLetterSpacing: number,
): TextCondenseConfig =>
  getStationCondenseFromTier(defaultLetterSpacing, 'zh', getInitialTier(name, 'zh'));

export const getEnCondense = (
  name: string,
  defaultLetterSpacing: number,
): TextCondenseConfig =>
  getStationCondenseFromTier(defaultLetterSpacing, 'en', getInitialTier(name, 'en'));

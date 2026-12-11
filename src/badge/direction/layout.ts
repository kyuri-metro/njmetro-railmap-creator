import { getLineIdWidth } from '../common/lineId';
import { getCanvasSizes } from '../common/canvas';

const aTypeBadgeCanvas = getCanvasSizes('a');

export const canvas = {
  width: aTypeBadgeCanvas.direction,
  height: aTypeBadgeCanvas.height,
} as const;

export const chrome = {
  buttonLineHeight: 157.5,
} as const;

export const margins = {
  left: 171,
  right: 167.5,
} as const;

export const gaps = {
  arrow: 81,
  stationLabel: 92,
  nextSection: 109,
  lineBadge: 82,
} as const;

export const arrow = {
  width: 340,
  rightwardTranslateY: 294.5,
  path: 'm 145.5,0 h 71 L 99.5,119 H 340 v 55 H 100 l 120.5,120.5 h -74 L 0,148 Z',
} as const;

export const lineBadge = {
  height: 297.5,
  top: 218,
} as const;

export const terminus = {
  lineBadgeLeft: 539.5,
  lineNameTop: 176.5,
  terminusLabelRightGap: 538.5,
  terminusLabelTop: 174,
} as const;

export const anchors = {
  arrowTop: 219,
  toLabelTop: 311.5,
  nextLabelTop: 313.5,
  toStationTop: 174,
  nextStationTop: 176.5,
} as const;

export type StackedTextLayout = {
  zhFontSize: string;
  zhBaselineY: number;
  enFontSize: string;
  enBaselineY: number;
};

export const stationNameText = {
  zhFontSize: 195.5,
  enFontSize: 82.5,
} as const;

export const defaultLetterSpacing = {
  toZh: 11,
  toEn: 2,
  nextZh: 10.5,
  nextEn: 0.5,
} as const;

export const stationNameTextLayout = {
  to: {
    zhFontSize: '195.5px',
    zhBaselineY: 103,
    enFontSize: '82.5px',
    enBaselineY: 238.5,
  },
  next: {
    zhFontSize: '195.5px',
    zhBaselineY: 104.5,
    enFontSize: '82.5px',
    enBaselineY: 240,
  },
} as const satisfies Record<'to' | 'next', StackedTextLayout>;

type DirectionBadgeLabelLineSpec = {
  fontSize: number;
  x: number;
  y: number;
  letterSpacing: number;
};

export const labelText = {
  to: {
    zh: { fontSize: 115.5, x: 0, y: 155.5, letterSpacing: 6 },
    en: { fontSize: 55.5, x: 10, y: 238.5, letterSpacing: 3.5 },
  },
  next: {
    zh: { fontSize: 115.5, x: 0, y: 157.5, letterSpacing: 8 },
    en: { fontSize: 55.5, x: 11.5, y: 241, letterSpacing: 3.5 },
  },
  lineName: {
    zh: { letterSpacing: defaultLetterSpacing.toZh },
    en: { letterSpacing: defaultLetterSpacing.toEn },
  },
  terminus: {
    zh: { letterSpacing: defaultLetterSpacing.nextZh },
    en: { letterSpacing: defaultLetterSpacing.nextEn },
  },
} as const satisfies Record<string, Record<string, Partial<DirectionBadgeLabelLineSpec>>>;

export const width = canvas.width;
export const lineBadgeHeight = lineBadge.height;
export const leftMargin = margins.left;
export const rightMargin = margins.right;
export const arrowWidth = arrow.width;
export const arrowGap = gaps.arrow;
export const stationLabelGap = gaps.stationLabel;
export const nextSectionGap = gaps.nextSection;
export const lineBadgeGap = gaps.lineBadge;

export type DirectionLayoutConstraintSnapshot = {
  maxTotalWidth: number;
  fits: boolean;
};

export const getSectionMaxWidth = (
  direction: 'l' | 'r',
  lineBadgeWidth: number,
  canvasWidth: number = canvas.width,
) => {
  if (direction === 'l') {
    const sectionLeft =
      margins.left +
      arrow.width +
      gaps.arrow +
      lineBadgeWidth +
      gaps.lineBadge;

    return canvasWidth - margins.right - sectionLeft;
  }

  const sectionLeft =
    margins.left + arrow.width + gaps.arrow;

  return (
    canvasWidth -
    margins.right -
    sectionLeft -
    lineBadgeWidth -
    gaps.lineBadge
  );
};

export const getSectionMaxWidthForLineId = (
  direction: 'l' | 'r',
  lineId: string,
  canvasWidth: number = canvas.width,
) => {
  const lineBadgeWidth = getLineIdWidth(lineId, lineBadge.height) ?? 0;

  return getSectionMaxWidth(direction, lineBadgeWidth, canvasWidth);
};


import { scaleTransform, type BadgeTextCondenseConfig } from '../common/text';

export const getCurrentStationBadgeZhCondense = (
  name: string,
  defaultLetterSpacing: number,
): BadgeTextCondenseConfig => {
  if (name.length >= 7) {
    return { letterSpacing: 0, transform: scaleTransform(0.885) };
  }

  return { letterSpacing: defaultLetterSpacing, transform: undefined };
};

export const getCurrentStationBadgeEnCondense = (
  name: string,
  defaultLetterSpacing: number,
): BadgeTextCondenseConfig => {
  if (name.length >= 23) {
    return { letterSpacing: 0, transform: scaleTransform(0.855) };
  }

  return { letterSpacing: defaultLetterSpacing, transform: undefined };
};

import { scaleTransform, type BadgeTextCondenseConfig } from './badge/common/text';

export type { BadgeTextCondenseConfig } from './badge/common/text';

export const getRouteZhNameCondense = (name: string): BadgeTextCondenseConfig => {
  if (name.length >= 14) {
    return { letterSpacing: 0, transform: scaleTransform(0.5) };
  }

  if (name.length >= 7) {
    return { letterSpacing: 0, transform: scaleTransform(0.8) };
  }

  return { letterSpacing: 4, transform: undefined };
};

import { scaleXTransform, type TextCondenseConfig } from '../common/text';

export const getZhCondense = (name: string): TextCondenseConfig => {
  if (name.length >= 14) {
    return { letterSpacing: 0, transform: scaleXTransform(0.5) };
  }

  if (name.length >= 7) {
    return { letterSpacing: 0, transform: scaleXTransform(0.8) };
  }

  return { letterSpacing: 4, transform: undefined };
};


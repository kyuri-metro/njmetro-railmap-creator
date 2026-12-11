import { scaleXTransform, type TextCondenseConfig } from '../common/text';

export const getZhCondense = (
  name: string,
  defaultLetterSpacing: number,
): TextCondenseConfig => {
  if (name.length >= 7) {
    return { letterSpacing: 0, transform: scaleXTransform(0.885) };
  }

  return { letterSpacing: defaultLetterSpacing, transform: undefined };
};

export const getEnCondense = (
  name: string,
  defaultLetterSpacing: number,
): TextCondenseConfig => {
  if (name.length >= 23) {
    return { letterSpacing: 0, transform: scaleXTransform(0.855) };
  }

  return { letterSpacing: defaultLetterSpacing, transform: undefined };
};

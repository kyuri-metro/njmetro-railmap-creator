export type TextCondenseConfig = {
  letterSpacing: number | undefined;
  transform: string | undefined;
};

export const scaleXTransform = (scaleX: number): string => `scale(${scaleX}, 1)`;

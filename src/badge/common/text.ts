export type BadgeTextCondenseConfig = {
  letterSpacing: number | undefined;
  transform: string | undefined;
};

export const scaleTransform = (scaleX: number): string => `scale(${scaleX}, 1)`;

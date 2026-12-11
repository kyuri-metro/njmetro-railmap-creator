import { getBadgeCanvasSizes, type TrainType } from '../badge/common/canvas';

export const adjustTotalLengthForTrainTypeChange = (
  previousType: TrainType,
  nextType: TrainType,
  totalLength: number,
): number => {
  if (previousType === nextType) {
    return Math.max(0, Math.trunc(totalLength));
  }

  const delta = getBadgeCanvasSizes(nextType).route - getBadgeCanvasSizes(previousType).route;
  return Math.max(0, Math.trunc(totalLength) + delta);
};

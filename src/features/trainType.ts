import { getCanvasSizes, type TrainType } from '../badge/common/canvas';

export const adjustTotalLengthForTrainTypeChange = (
  previousType: TrainType,
  nextType: TrainType,
  totalLength: number,
): number => {
  if (previousType === nextType) {
    return Math.max(0, Math.trunc(totalLength));
  }

  const delta = getCanvasSizes(nextType).route - getCanvasSizes(previousType).route;
  return Math.max(0, Math.trunc(totalLength) + delta);
};

import type { StationItem } from './features/generatorSlice';

export type SegmentTransferFlipHint = Readonly<{
  showHint: true;
  stationIndex: number;
  
  suggestFlipTo: boolean;
}> | Readonly<{
  showHint: false;
}>;

const placeAbove = (index: number, flipFirstStationVertical: boolean): boolean =>
  (index % 2 === 0) !== flipFirstStationVertical;

const listSegmentTransferLabelConflicts = (
  stations: readonly StationItem[],
  flipFirstStationVertical: boolean,
  segmentEndStationIndices: ReadonlySet<number>,
): number[] => {
  const conflicts: number[] = [];
  for (const index of segmentEndStationIndices) {
    const station = stations[index];
    if (!station || station.transfer.length === 0) {
      continue;
    }
    if (placeAbove(index, flipFirstStationVertical)) {
      conflicts.push(index);
    }
  }
  conflicts.sort((a, b) => a - b);
  return conflicts;
};

export const resolveSegmentTransferFlipHint = (
  stations: readonly StationItem[],
  flipFirstStationVertical: boolean,
  segmentEndStationIndices: ReadonlySet<number>,
): SegmentTransferFlipHint => {
  const current = listSegmentTransferLabelConflicts(
    stations,
    flipFirstStationVertical,
    segmentEndStationIndices,
  );
  if (current.length === 0) {
    return { showHint: false };
  }

  const flipped = listSegmentTransferLabelConflicts(
    stations,
    !flipFirstStationVertical,
    segmentEndStationIndices,
  );
  if (flipped.length > 0) {
    return { showHint: false };
  }

  return {
    showHint: true,
    stationIndex: current[0]!,
    suggestFlipTo: !flipFirstStationVertical,
  };
};

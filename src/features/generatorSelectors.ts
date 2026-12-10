import type { RootState } from '../store';

const selectGenerator = (state: RootState) => state.generator.present;

export const selectStations = (state: RootState) => selectGenerator(state).stnList;
export const selectCurrentStationId = (state: RootState) => selectGenerator(state).currentStnId;
export const selectLineId = (state: RootState) => selectGenerator(state).lineId;
export const selectIdColor = (state: RootState) => selectGenerator(state).idColor;
export const selectIdTextColor = (state: RootState) => selectGenerator(state).idTextColor;
export const selectDirection = (state: RootState) => selectGenerator(state).direction;
export const selectTrainType = (state: RootState) => selectGenerator(state).trainType;
export const selectTotalLength = (state: RootState) => selectGenerator(state).totalLength;
export const selectThroughIconHeight = (state: RootState) => selectGenerator(state).throughIconHeight;
export const selectThroughRunning = (state: RootState) => selectGenerator(state).throughRunning;
export const selectShowStationTypeIcons = (state: RootState) => selectGenerator(state).showStationTypeIcons;
export const selectUseCapsuleTransferMarkers = (state: RootState) =>
  selectGenerator(state).useCapsuleTransferMarkers;
export const selectFlipFirstStationVertical = (state: RootState) =>
  selectGenerator(state).flipFirstStationVertical;

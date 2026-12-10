import { useCallback } from 'react';
import { useAppDispatch, useAppSelector } from '../hooks';
import { selectCurrentStationId } from '../features/generatorSelectors';
import { insertStation, type StationItem } from '../features/generatorSlice';

const createEmptyStation = (id: string): StationItem => ({
  id,
  chName: '',
  enName: '',
  type: 'none',
  transfer: [],
});

export const useStationInsertion = () => {
  const dispatch = useAppDispatch();
  const currentStnId = useAppSelector(selectCurrentStationId);

  return useCallback(
    (position: 'before' | 'after' | 'start' | 'end', basisStationId?: string) => {
      const basisId =
        position === 'before' || position === 'after'
          ? (basisStationId ?? currentStnId)
          : undefined;

      dispatch(
        insertStation({
          position,
          basisId,
          station: createEmptyStation(`station-${crypto.randomUUID()}`),
        }),
      );
    },
    [currentStnId, dispatch],
  );
};

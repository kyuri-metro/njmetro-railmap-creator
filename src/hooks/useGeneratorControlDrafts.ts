import { useRef } from 'react';
import { useAppDispatch, useAppSelector } from '../hooks';
import { selectAutoFillNjmetroLineColor } from '../features/preferencesSlice';
import { selectLineId, selectTotalLength } from '../features/generatorSelectors';
import { getNjmetroLineBackgroundColor, getNjmetroLineForegroundColor } from '../njmetroLinePalette';
import {
  setLineId,
  setLineIdWithPalette,
  setTotalLength,
  type GeneratorState,
} from '../features/generatorSlice';
import {
  normalizeLineIdDraft,
  parseTotalLengthDraft,
  useDebouncedGeneratorField,
  type DebouncedGeneratorField,
} from './useDebouncedGeneratorField';

export type GeneratorControlDrafts = {
  totalLength: DebouncedGeneratorField;
  lineId: DebouncedGeneratorField;
  syncFromGenerator: (state: GeneratorState) => void;
};

export function useGeneratorControlDrafts(): GeneratorControlDrafts {
  const dispatch = useAppDispatch();
  const totalLengthValue = useAppSelector(selectTotalLength);
  const lineIdValue = useAppSelector(selectLineId);
  const autoFillLineColor = useAppSelector(selectAutoFillNjmetroLineColor);
  const autoFillLineColorRef = useRef(autoFillLineColor);
  autoFillLineColorRef.current = autoFillLineColor;

  const totalLength = useDebouncedGeneratorField({
    committedValue: totalLengthValue,
    formatCommitted: String,
    parse: parseTotalLengthDraft,
    onCommit: (value) => {
      dispatch(setTotalLength(value));
    },
    transformInput: (raw) => raw.replace(/\D/g, ''),
  });


  const lineId = useDebouncedGeneratorField({
    committedValue: lineIdValue,
    formatCommitted: (value) => value,
    parse: normalizeLineIdDraft,
    onCommit: (value) => {
      if (!autoFillLineColorRef.current) {
        dispatch(setLineId(value));
        return;
      }

      dispatch(
        setLineIdWithPalette({
          lineId: value,
          color: getNjmetroLineBackgroundColor(value) ?? undefined,
          textColor: getNjmetroLineForegroundColor(value) ?? undefined,
        }),
      );
    },
    transformInput: normalizeLineIdDraft,
  });

  const syncFromGenerator = (state: GeneratorState) => {
    totalLength.resetFromCommitted(String(state.totalLength));
    lineId.resetFromCommitted(state.lineId);
  };

  return { totalLength, lineId, syncFromGenerator };
}

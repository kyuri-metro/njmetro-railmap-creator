import { createContext, useCallback, useContext, useMemo, useRef, type ReactNode } from 'react';
import type { GeneratorState } from '../features/generatorSlice';
import {
  useGeneratorControlDrafts,
  type GeneratorControlDrafts,
} from './useGeneratorControlDrafts';

type DraftValues = Pick<GeneratorControlDrafts, 'totalLength' | 'lineId'>;

const DraftValuesContext = createContext<DraftValues | null>(null);
const DraftSyncContext = createContext<((state: GeneratorState) => void) | null>(null);

export const GeneratorDraftsProvider = ({ children }: Readonly<{ children: ReactNode }>) => {
  const drafts = useGeneratorControlDrafts();
  const draftsRef = useRef(drafts);
  draftsRef.current = drafts;
  const sync = useCallback((state: GeneratorState) => {
    draftsRef.current.syncFromGenerator(state);
  }, []);
  const values = useMemo(
    () => ({
      totalLength: drafts.totalLength,
      lineId: drafts.lineId,
    }),
    [drafts.lineId, drafts.totalLength],
  );

  return (
    <DraftSyncContext.Provider value={sync}>
      <DraftValuesContext.Provider value={values}>{children}</DraftValuesContext.Provider>
    </DraftSyncContext.Provider>
  );
};

export const useGeneratorDraftValues = () => {
  const context = useContext(DraftValuesContext);

  if (!context) {
    throw new Error('useGeneratorDraftValues must be used within GeneratorDraftsProvider');
  }

  return context;
};

export const useGeneratorDraftSync = () => {
  const context = useContext(DraftSyncContext);

  if (!context) {
    throw new Error('useGeneratorDraftSync must be used within GeneratorDraftsProvider');
  }

  return context;
};

import { getDefaultGeneratorState, type GeneratorState } from './generatorSlice';

const WORKSPACE_KEY = 'njmetro-railmap-current-workspace-v1';

type StoredWorkspace = {
  version: 1;
  state: GeneratorState;
};

const isGeneratorState = (value: unknown): value is GeneratorState => {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const state = value as Partial<GeneratorState>;

  return (
    Array.isArray(state.stnList) &&
    typeof state.currentStnId === 'string' &&
    typeof state.totalLength === 'number' &&
    typeof state.lineId === 'string' &&
    typeof state.idColor === 'string' &&
    typeof state.idTextColor === 'string' &&
    typeof state.trainType === 'string'
  );
};

export const readPersistedWorkspace = (): GeneratorState | null => {
  if (typeof window === 'undefined') {
    return null;
  }

  try {
    const raw = window.localStorage.getItem(WORKSPACE_KEY);

    if (!raw) {
      return null;
    }

    const parsed = JSON.parse(raw) as Partial<StoredWorkspace>;

    if (parsed.version !== 1 || !isGeneratorState(parsed.state)) {
      return null;
    }

    return {
      ...getDefaultGeneratorState(),
      ...parsed.state,
      stnList: parsed.state.stnList.map((station) => ({
        ...station,
        transfer: station.transfer.map((line) => ({ ...line })),
      })),
      throughRunning: parsed.state.throughRunning
        ? {
            ...parsed.state.throughRunning,
            segments: parsed.state.throughRunning.segments.map((segment) => ({ ...segment })),
            joinStationIds: [...parsed.state.throughRunning.joinStationIds],
          }
        : null,
    };
  } catch {
    return null;
  }
};

export const writePersistedWorkspace = (state: GeneratorState) => {
  if (typeof window === 'undefined') {
    return;
  }

  try {
    const payload: StoredWorkspace = { version: 1, state };
    window.localStorage.setItem(WORKSPACE_KEY, JSON.stringify(payload));
  } catch {
    // localStorage 可能被禁用或已满；自动持久化失败不应打断编辑。
  }
};

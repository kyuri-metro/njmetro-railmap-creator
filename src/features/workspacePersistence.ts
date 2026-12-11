import { normalizeTransferLines } from '../normalizeTransfer';
import { normalizeThroughRunning } from '../throughRunning';
import { getDefaultGeneratorState, type GeneratorState, type StationItem, type TransferLine } from './generatorSlice';
import { TRAIN_TYPE_OPTIONS } from '../trainTypeLayout';

const WORKSPACE_KEY = 'njmetro-railmap-current-workspace-v1';
const WORKSPACE_BACKUP_KEY = 'njmetro-railmap-invalid-workspace-v1';

type StoredWorkspace = {
  version: 1;
  state: GeneratorState;
};

export type PersistedWorkspaceReadResult =
  | { status: 'empty' }
  | { status: 'ok'; state: GeneratorState }
  | { status: 'invalid'; raw: string; reason: string };

const trainTypes = new Set<string>(TRAIN_TYPE_OPTIONS.map((option) => option.value));

const isRecord = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === 'object';

const isTransferLine = (value: unknown): value is TransferLine => {
  if (!isRecord(value)) {
    return false;
  }

  return (
    typeof value.id === 'string' &&
    typeof value.color === 'string' &&
    (value.textColor === undefined || typeof value.textColor === 'string')
  );
};

const isStation = (value: unknown): value is StationItem => {
  if (!isRecord(value)) {
    return false;
  }

  return (
    typeof value.id === 'string' &&
    typeof value.chName === 'string' &&
    typeof value.enName === 'string' &&
    (value.type === 'none' || value.type === 'railway' || value.type === 'airport') &&
    Array.isArray(value.transfer) &&
    value.transfer.every(isTransferLine)
  );
};

const isThroughRunning = (value: unknown) => {
  if (value === null) {
    return true;
  }

  if (!isRecord(value)) {
    return false;
  }

  return (
    Array.isArray(value.segments) &&
    value.segments.every((segment) => isRecord(segment) && typeof segment.lineId === 'string') &&
    Array.isArray(value.joinStationIds) &&
    value.joinStationIds.every((id) => typeof id === 'string')
  );
};

const isGeneratorState = (value: unknown): value is GeneratorState => {
  if (!isRecord(value)) {
    return false;
  }

  return (
    Array.isArray(value.stnList) &&
    value.stnList.every(isStation) &&
    typeof value.currentStnId === 'string' &&
    typeof value.totalLength === 'number' &&
    Number.isFinite(value.totalLength) &&
    (value.direction === 'l' || value.direction === 'r') &&
    typeof value.lineId === 'string' &&
    typeof value.idColor === 'string' &&
    typeof value.idTextColor === 'string' &&
    typeof value.showStationTypeIcons === 'boolean' &&
    typeof value.useCapsuleTransferMarkers === 'boolean' &&
    typeof value.flipFirstStationVertical === 'boolean' &&
    typeof value.throughIconHeight === 'number' &&
    Number.isFinite(value.throughIconHeight) &&
    typeof value.trainType === 'string' &&
    trainTypes.has(value.trainType) &&
    isThroughRunning(value.throughRunning)
  );
};

export const parsePersistedWorkspace = (raw: string): PersistedWorkspaceReadResult => {
  try {
    const parsed = JSON.parse(raw) as Partial<StoredWorkspace>;

    if (parsed.version !== 1 || !isGeneratorState(parsed.state)) {
      return { status: 'invalid', raw, reason: '工作区数据结构不受支持。' };
    }

    const throughRunning = parsed.state.throughRunning
      ? normalizeThroughRunning(parsed.state.throughRunning, parsed.state.stnList)
      : null;

    if (parsed.state.throughRunning && throughRunning === null) {
      return { status: 'invalid', raw, reason: '贯通运行配置无效。' };
    }

    return {
      status: 'ok',
      state: {
        ...getDefaultGeneratorState(),
        ...parsed.state,
        stnList: parsed.state.stnList.map((station) => ({
          ...station,
          transfer: normalizeTransferLines(station.transfer),
        })),
        throughRunning,
      },
    };
  } catch {
    return { status: 'invalid', raw, reason: '工作区 JSON 无法解析。' };
  }
};

export const readPersistedWorkspace = (): PersistedWorkspaceReadResult => {
  if (typeof window === 'undefined') {
    return { status: 'empty' };
  }

  const raw = window.localStorage.getItem(WORKSPACE_KEY);

  if (!raw) {
    return { status: 'empty' };
  }

  return parsePersistedWorkspace(raw);
};

export const backupPersistedWorkspaceRaw = (raw: string) => {
  try {
    window.localStorage.setItem(WORKSPACE_BACKUP_KEY, raw);
  } catch {
    // 备份失败时仍允许用户通过当前对话框下载原始内容。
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


import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getDefaultGeneratorState } from './generatorSlice';
import { readPersistedWorkspace } from './workspacePersistence';

const storage = new Map<string, string>();

vi.stubGlobal('window', {
  localStorage: {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
  },
});

describe('readPersistedWorkspace', () => {
  beforeEach(() => {
    storage.clear();
  });

  it('returns empty when no workspace is stored', () => {
    expect(readPersistedWorkspace()).toEqual({ status: 'empty' });
  });

  it('returns invalid with the raw payload when JSON is malformed', () => {
    storage.set('njmetro-railmap-current-workspace-v1', '{not-json');

    expect(readPersistedWorkspace()).toEqual({
      status: 'invalid',
      raw: '{not-json',
      reason: '工作区 JSON 无法解析。',
    });
  });

  it('returns invalid instead of throwing when nested station data is malformed', () => {
    storage.set(
      'njmetro-railmap-current-workspace-v1',
      JSON.stringify({
        version: 1,
        state: {
          ...getDefaultGeneratorState(),
          stnList: [{ id: 'broken' }],
        },
      }),
    );

    expect(readPersistedWorkspace()).toMatchObject({
      status: 'invalid',
      reason: '工作区数据结构不受支持。',
    });
  });

  it('normalizes a valid workspace', () => {
    const state = getDefaultGeneratorState();
    storage.set(
      'njmetro-railmap-current-workspace-v1',
      JSON.stringify({ version: 1, state }),
    );

    const result = readPersistedWorkspace();

    expect(result.status).toBe('ok');
    if (result.status === 'ok') {
      expect(result.state.stnList).toHaveLength(state.stnList.length);
      expect(result.state.throughRunning).toBeNull();
    }
  });
});

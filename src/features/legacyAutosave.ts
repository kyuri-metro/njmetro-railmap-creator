export type LegacyAutosaveEntry = {
  id: string;
  savedAt: number;
  yaml: string;
  summary: string;
};

export type LegacyAutosaveSettings = {
  intervalSeconds: number;
  maxEntries: number;
  autoFillNjmetroLineColor: boolean;
};

const ENTRIES_KEY = 'njmetro-railmap-autosave-entries';
const SETTINGS_KEY = 'njmetro-railmap-autosave-settings';

const readJson = (key: string): unknown => {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

export const readLegacyAutosave = (): {
  entries: LegacyAutosaveEntry[];
  settings: LegacyAutosaveSettings | null;
} => {
  const rawEntries = readJson(ENTRIES_KEY);
  const entries = Array.isArray(rawEntries)
    ? rawEntries
        .filter((item): item is LegacyAutosaveEntry => {
          if (!item || typeof item !== 'object') {
            return false;
          }

          const entry = item as Partial<LegacyAutosaveEntry>;
          return (
            typeof entry.id === 'string' &&
            typeof entry.savedAt === 'number' &&
            typeof entry.yaml === 'string' &&
            typeof entry.summary === 'string'
          );
        })
        .sort((left, right) => right.savedAt - left.savedAt)
    : [];

  const rawSettings = readJson(SETTINGS_KEY);
  const settings =
    rawSettings && typeof rawSettings === 'object'
      ? (rawSettings as Partial<LegacyAutosaveSettings>)
      : null;

  return {
    entries,
    settings:
      settings &&
      typeof settings.intervalSeconds === 'number' &&
      typeof settings.maxEntries === 'number' &&
      typeof settings.autoFillNjmetroLineColor === 'boolean'
        ? {
            intervalSeconds: settings.intervalSeconds,
            maxEntries: settings.maxEntries,
            autoFillNjmetroLineColor: settings.autoFillNjmetroLineColor,
          }
        : null,
  };
};

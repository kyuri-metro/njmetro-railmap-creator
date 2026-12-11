export type AppPreferences = {
  autoFillNjmetroLineColor: boolean;
};

const PREFERENCES_KEY = 'njmetro-railmap-preferences';

export const DEFAULT_APP_PREFERENCES: AppPreferences = {
  autoFillNjmetroLineColor: true,
};

export const readAppPreferences = (): AppPreferences => {
  if (typeof window === 'undefined') {
    return DEFAULT_APP_PREFERENCES;
  }

  try {
    const raw = window.localStorage.getItem(PREFERENCES_KEY);

    if (!raw) {
      return DEFAULT_APP_PREFERENCES;
    }

    const parsed = JSON.parse(raw) as Partial<AppPreferences>;

    return {
      autoFillNjmetroLineColor:
        typeof parsed.autoFillNjmetroLineColor === 'boolean'
          ? parsed.autoFillNjmetroLineColor
          : DEFAULT_APP_PREFERENCES.autoFillNjmetroLineColor,
    };
  } catch {
    return DEFAULT_APP_PREFERENCES;
  }
};

export const writeAppPreferences = (preferences: AppPreferences): AppPreferences => {
  const normalized: AppPreferences = {
    autoFillNjmetroLineColor: preferences.autoFillNjmetroLineColor,
  };

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(PREFERENCES_KEY, JSON.stringify(normalized));
    } catch {
      // 偏好持久化失败不应阻断编辑。
    }
  }

  return normalized;
};

import { useLayoutEffect, useState } from 'react';

export type ThemeMode = 'light' | 'dark';

const themeStorageKey = 'site-theme';
const themeTransitionLockClassName = 'theme-transition-lock';

const getInitialThemeMode = (): ThemeMode => {
  const rootElement = document.documentElement;

  if (rootElement.classList.contains('dark')) {
    return 'dark';
  }

  return 'light';
};

let themeTransitionLockToken = 0;

const scheduleThemeTransitionUnlock = () => {
  themeTransitionLockToken += 1;
  const currentLockToken = themeTransitionLockToken;

  window.requestAnimationFrame(() => {
    window.requestAnimationFrame(() => {
      if (themeTransitionLockToken !== currentLockToken) {
        return;
      }

      document.documentElement.classList.remove(themeTransitionLockClassName);
    });
  });
};

const applyThemeMode = (themeMode: ThemeMode, disableTransitions = false) => {
  const rootElement = document.documentElement;

  if (disableTransitions) {
    rootElement.classList.add(themeTransitionLockClassName);
  }

  const isDark = themeMode === 'dark';

  rootElement.classList.toggle('dark', isDark);
  rootElement.classList.toggle('light', !isDark);
  rootElement.classList.toggle('cds--g100', isDark);
  rootElement.classList.toggle('cds--g10', !isDark);
  rootElement.style.colorScheme = themeMode;

  if (disableTransitions) {
    scheduleThemeTransitionUnlock();
  }
};

export const useThemeMode = () => {
  const [themeMode, setThemeMode] = useState<ThemeMode>(getInitialThemeMode);

  useLayoutEffect(() => {
    applyThemeMode(themeMode);
  }, [themeMode]);

  const toggleTheme = () => {
    const nextThemeMode: ThemeMode = themeMode === 'dark' ? 'light' : 'dark';
    setThemeMode(nextThemeMode);
    window.localStorage.setItem(themeStorageKey, nextThemeMode);
    applyThemeMode(nextThemeMode, true);
  };

  return { themeMode, toggleTheme };
};

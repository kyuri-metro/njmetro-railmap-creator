import { useLayoutEffect } from 'react';
import { applyLineThemePalette } from '../lineThemePalette';

export function useLineThemePalette(idColor: string) {
  useLayoutEffect(() => {
    applyLineThemePalette(document.documentElement, idColor);
  }, [idColor]);
}

import { useLayoutEffect, useState } from 'react';

const DEFAULT_THRESHOLD_MS = 16;

// snapshot 更新后若一帧内未绘制完成，显示加载层；下一帧到达后清除。
export function usePreviewLoadingOverlay<T>(snapshot: T, thresholdMs = DEFAULT_THRESHOLD_MS): boolean {
  const [visible, setVisible] = useState(false);

  useLayoutEffect(() => {
    let cancelled = false;
    const showTimer = window.setTimeout(() => {
      if (!cancelled) {
        setVisible(true);
      }
    }, thresholdMs);

    const rafId = window.requestAnimationFrame(() => {
      window.clearTimeout(showTimer);
      if (!cancelled) {
        setVisible(false);
      }
    });

    return () => {
      cancelled = true;
      window.clearTimeout(showTimer);
      window.cancelAnimationFrame(rafId);
      setVisible(false);
    };
  }, [snapshot, thresholdMs]);

  return visible;
}

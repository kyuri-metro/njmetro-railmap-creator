import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Popover, PopoverContent } from '@carbon/react';

import type { SvgBox } from './svgPositioning';

const HIDE_DELAY_MS = 220;

type PreviewHintRingOverlayProps = Readonly<{
  viewWidth: number;
  viewHeight: number;
  box: SvgBox;
  ariaLabel: string;
  children: ReactNode;
}>;

/** 预览用 HTML 提示圆环：Carbon Popover 负责浮窗定位、关闭与键盘交互。 */
export function PreviewHintRingOverlay({
  viewWidth,
  viewHeight,
  box,
  ariaLabel,
  children,
}: PreviewHintRingOverlayProps) {
  const [tooltipVisible, setTooltipVisible] = useState(false);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const contentId = `${useId().replace(/:/g, '')}-line-id-attribution`;

  const clearHideTimer = useCallback(() => {
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  }, []);

  const showTooltip = useCallback(() => {
    clearHideTimer();
    setTooltipVisible(true);
  }, [clearHideTimer]);

  const scheduleHideTooltip = useCallback(() => {
    clearHideTimer();
    hideTimerRef.current = window.setTimeout(() => {
      setTooltipVisible(false);
      hideTimerRef.current = null;
    }, HIDE_DELAY_MS);
  }, [clearHideTimer]);

  useEffect(() => () => clearHideTimer(), [clearHideTimer]);

  useEffect(() => {
    if (!tooltipVisible) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setTooltipVisible(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [tooltipVisible]);

  const leftPct = (box.x / viewWidth) * 100;
  const topPct = (box.y / viewHeight) * 100;
  const widthPct = (box.width / viewWidth) * 100;
  const heightPct = (box.height / viewHeight) * 100;

  return (
    <div className="line-id-attribution-layer">
      <div
        className="line-id-attribution-anchor"
        style={{
          left: `${leftPct}%`,
          top: `${topPct}%`,
          width: `${widthPct}%`,
          height: `${heightPct}%`,
        }}
        onMouseEnter={showTooltip}
        onMouseLeave={scheduleHideTooltip}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            setTooltipVisible(false);
          }
        }}
      >
        <Popover
          align="bottom"
          autoAlign
          open={tooltipVisible}
          onRequestClose={() => setTooltipVisible(false)}
          onMouseEnter={showTooltip}
          onMouseLeave={scheduleHideTooltip}
        >
          <button
            type="button"
            className="line-id-attribution-hit"
            aria-label={ariaLabel}
            aria-expanded={tooltipVisible}
            aria-controls={contentId}
            onClick={() => setTooltipVisible(true)}
            onFocus={showTooltip}
            onBlur={scheduleHideTooltip}
          >
            <span className="line-id-attribution-dot" aria-hidden />
          </button>
          <PopoverContent
            id={contentId}
            className="cds--type-body-compact-01"
            onMouseEnter={showTooltip}
            onMouseLeave={scheduleHideTooltip}
            onFocus={showTooltip}
            onBlur={scheduleHideTooltip}
          >
            {children}
          </PopoverContent>
        </Popover>
      </div>
    </div>
  );
}

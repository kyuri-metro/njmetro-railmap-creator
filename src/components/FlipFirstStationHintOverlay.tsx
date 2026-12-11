import type { SvgBox } from './svgPositioning';
import { PreviewHintRingOverlay } from './PreviewHintRingOverlay';

type FlipFirstStationHintOverlayProps = Readonly<{
  viewWidth: number;
  viewHeight: number;
  box: SvgBox;
  
  suggestFlipTo: boolean;
}>;

export function FlipFirstStationHintOverlay({
  viewWidth,
  viewHeight,
  box,
  suggestFlipTo,
}: FlipFirstStationHintOverlayProps) {
  const action = suggestFlipTo ? '勾选' : '取消勾选';
  const message = `可${action}「反转首站上下」，以消除分段指示与换乘线号的重叠`;

  return (
    <PreviewHintRingOverlay
      viewWidth={viewWidth}
      viewHeight={viewHeight}
      box={box}
      ariaLabel={message}
    >
      <p>{message}</p>
    </PreviewHintRingOverlay>
  );
}

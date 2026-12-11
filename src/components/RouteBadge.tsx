import { useCallback, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactElement } from 'react';
import { getZhCondense } from '../badge/route/text';
import type { TextCondenseConfig } from '../badge/common/text';
import type { GeneratorState, StationItem, TransferLine } from '../features/generatorSlice';
import { dings, sansLatin, sansZh } from '../badge/common/fonts';
import { getLineIdWidth } from '../badge/common/lineId';
import { measureTextWidth } from '../badge/common/measureText';
import {
  currentCard,
  arrow,
  arrowScale,
  gaps,
  layoutOffsetX,
  line,
  radii,
  transferIcon,
  transferLineId,
  throughRunningSpec,
} from '../badge/route/layout';
import { getCanvasSizes } from '../badge/common/canvas';
import {
  buildSegmentEndBlocks,
  formatThroughRunningNotice,
  isTwoDigitLineId,
  type SegmentEndBlock,
} from '../features/throughRunning';
import { LineIdBadge } from './LineIdBadge';
import { useSvgPositioner } from './svgPositioning';
import { getDebugCase } from '../debugCases';

type RouteBadgeProps = Readonly<{
  data: GeneratorState;
}>;

const zhTextStyle = (letterSpacing?: number, fill = '#000000'): CSSProperties => ({
  fontFamily: sansZh,
  fill,
  letterSpacing: letterSpacing !== undefined ? `${letterSpacing}px` : undefined,
});

const enTextStyle = (letterSpacing?: number, fill = '#000000'): CSSProperties => ({
  fontFamily: sansLatin,
  fill,
  letterSpacing: letterSpacing ? `${letterSpacing}px` : undefined,
});

const stationTypeIconMap = {
  railway: '\uE000',
  airport: '\uE001',
} as const;

const getStationTypeIcon = (type: StationItem['type']) => {
  if (type === 'none') {
    return null;
  }

  return stationTypeIconMap[type];
};

const routeZhNameFontSize = 51;

/** 从 `scale(sx, 1)` 提取水平缩放；无 transform 时为 1。 */
const routeZhNameScaleX = (transform: string | undefined): number => {
  if (!transform) {
    return 1;
  }

  const match = /^scale\(([^,\s]+)/.exec(transform);
  const scaleX = match ? Number(match[1]) : Number.NaN;
  return Number.isFinite(scaleX) && scaleX > 0 ? scaleX : 1;
};

/** 站名被水平压缩时，图标单独测宽居中，避免与汉字一起被 scaleX 压扁。 */
const RouteZhNameRow = ({
  chName,
  condense,
  fill = '#000000',
  letterSpacing,
  stationTypeIcon,
}: {
  chName: string;
  condense: TextCondenseConfig;
  fill?: string;
  letterSpacing: number | undefined;
  stationTypeIcon: string | null;
}) => {
  const scaleX = routeZhNameScaleX(condense.transform);

  if (!stationTypeIcon || scaleX === 1) {
    return (
      <text
        x="0"
        y={routeZhNameFontSize}
        textAnchor="middle"
        fontSize={`${routeZhNameFontSize}px`}
        style={zhTextStyle(letterSpacing, fill)}
        transform={condense.transform}
      >
        {stationTypeIcon ? <tspan fontFamily={dings}>{stationTypeIcon}</tspan> : null}
        {chName}
      </text>
    );
  }

  const spacing = letterSpacing ?? 0;
  const iconWidth = measureTextWidth(stationTypeIcon, dings, routeZhNameFontSize);
  const nameWidth = measureTextWidth(chName, sansZh, routeZhNameFontSize, spacing, scaleX);
  const totalWidth = iconWidth + spacing + nameWidth;
  const originX = -totalWidth / 2;
  const nameTranslateX = originX + iconWidth + spacing;

  return (
    <g>
      <text
        x={originX}
        y={routeZhNameFontSize}
        textAnchor="start"
        fontSize={`${routeZhNameFontSize}px`}
        style={{ fontFamily: dings, fill }}
      >
        {stationTypeIcon}
      </text>
      <g transform={`translate(${nameTranslateX} 0) scale(${scaleX}, 1)`}>
        <text
          x="0"
          y={routeZhNameFontSize}
          textAnchor="start"
          fontSize={`${routeZhNameFontSize}px`}
          style={zhTextStyle(letterSpacing, fill)}
        >
          {chName}
        </text>
      </g>
    </g>
  );
};

const lineCenterY = line.centerY;
const lineThickness = line.thickness;
const smallStationRadius = radii.small;
const endStationRadius = radii.endOuter;
const endStationInnerRadius = radii.endInner;
const currentOuterRadius = radii.currentOuter;
const currentInnerRadius = radii.currentInner;
const directionArrowBaseWidth = arrow.baseWidth;
const directionArrowBaseHeight = arrow.baseHeight;
const directionArrowGap = arrow.gap;
const directionArrowScale = arrowScale;
const routeLayoutOffsetX = layoutOffsetX;
const topLabelGap = gaps.topLabel;
const bottomLabelGap = gaps.bottomLabel;
const currentCardConnectorHeight = currentCard.connectorHeight;
const currentCardGap = currentCard.gap;
const currentCardHorizontalPadding = currentCard.horizontalPadding;
const currentCardTopPadding = currentCard.topPadding;
const currentCardBottomPadding = currentCard.bottomPadding;
const transferIconViewBoxX = transferIcon.viewBoxX;
const transferIconViewBoxWidth = transferIcon.viewBoxWidth;
const transferIconViewBoxHeight = transferIcon.viewBoxHeight;
const transferIconColor = transferIcon.color;
const currentStationAccent = currentCard.accent;
const transferIconPath = transferIcon.path;

const StationAnchorPoint = () => <rect x="-0.5" y="-0.5" width="1" height="1" fill="transparent" />;

const RouteLineSegment = ({ color, width: segmentWidth }: { color: string; width: number }) => (
  <rect x="0" y={-lineThickness / 2} width={segmentWidth} height={lineThickness} fill={color} />
);

const RouteLineReference = ({ width: segmentWidth }: { width: number }) => (
  <rect x="0" y={-lineThickness / 2} width={segmentWidth} height={lineThickness} fill="transparent" />
);

const EndStationMarker = ({ fill }: { fill: string }) => (
  <g>
    <circle cx="0" cy="0" r={endStationRadius} fill={fill} />
    <circle cx="0" cy="0" r={endStationInnerRadius} fill="#ffffff" />
  </g>
);

const StationMarker = () => <circle cx="0" cy="0" r={smallStationRadius} fill="#ffffff" />;

const CapsuleStationMarker = () => {
  const h = smallStationRadius * 2;
  return <rect x={-h} y={-h / 2} width={2 * h} height={h} rx={h / 2} ry={h / 2} fill="#ffffff" />;
};

const CurrentStationMarker = () => (
  <g>
    <circle cx="0" cy="0" r={currentOuterRadius} fill="#ff0000" />
    <circle cx="0" cy="0" r={currentInnerRadius} fill="#ffffff" />
  </g>
);

const DirectionArrow = ({ direction }: { direction: 'l' | 'r' }) => {
  const rotation = direction === 'l' ? 0 : 180;
  const translateX = direction === 'l' ? 0 : directionArrowBaseWidth * directionArrowScale;
  const translateY = direction === 'l' ? 0 : directionArrowBaseHeight * directionArrowScale;

  return (
    <g transform={`translate(${translateX} ${translateY}) rotate(${rotation}) scale(${directionArrowScale})`}>
      <path d={arrow.path} fill="#000000" />
    </g>
  );
};

const TransferStationIcon = ({
  color,
  symbolId,
  targetHeight,
  rotateDeg = 0,
}: {
  color: string;
  symbolId: string;
  targetHeight: number;
  rotateDeg?: number;
}) => {
  const scaledWidth = (transferIconViewBoxWidth / transferIconViewBoxHeight) * targetHeight;

  const icon = (
    <use
      href={`#${symbolId}`}
      x={-scaledWidth / 2}
      y={-targetHeight / 2}
      width={scaledWidth}
      height={targetHeight}
      color={color}
    />
  );

  if (rotateDeg === 0) {
    return icon;
  }

  return <g transform={`rotate(${rotateDeg})`}>{icon}</g>;
};

const TransferBadgeGroup = ({ lines }: { lines: TransferLine[] }) => {
  const gap = transferLineId.gap;
  const badgeHeight = transferLineId.badgeHeight;
  const supportedLines = lines
    .map((line) => ({ line, width: getLineIdWidth(line.id, badgeHeight) }))
    .filter((entry): entry is { line: TransferLine; width: number } => entry.width !== null);
  const widths = supportedLines.map((entry) => entry.width);
  const totalWidth = widths.reduce((sum, width) => sum + width, 0) + gap * Math.max(supportedLines.length - 1, 0);
  let cursorX = -totalWidth / 2;

  return (
    <g>
      {supportedLines.map(({ line, width }, index) => {
        const x = cursorX;
        cursorX += width + gap;

        return (
          <g key={`${line.id}-${line.color}-${line.textColor}-${index}`}>
            <g transform={`translate(${x} 0)`}>
              <LineIdBadge lineId={line.id} color={line.color} textColor={line.textColor} height={badgeHeight} />
            </g>
          </g>
        );
      })}
    </g>
  );
};

const ThroughChevronStack = ({
  color,
  pointingLeft,
}: {
  color: string;
  pointingLeft: boolean;
}) => {
  const {
    chevronPath,
    chevronScale,
    chevronRotateLeft,
    chevronRotateRight,
    chevronStep,
    chevronOpacities,
  } = throughRunningSpec;
  const theta = pointingLeft ? chevronRotateLeft : chevronRotateRight;

  return (
    <g>
      {chevronOpacities.map((opacity, index) => {
        const x = pointingLeft ? -index * chevronStep : index * chevronStep;
        return (
          <g key={opacity} transform={`translate(${x} 0) rotate(${theta}) scale(${chevronScale})`}>
            <path d={chevronPath} fill={color} fillOpacity={opacity} />
          </g>
        );
      })}
    </g>
  );
};

const SegmentEndBadge = ({
  lineId,
  color,
  textColor,
}: {
  lineId: string;
  color: string;
  textColor: string;
}) => {
  const height = throughRunningSpec.badgeHeight;

  return (
    <g transform={`translate(0 ${-height / 2})`}>
      <LineIdBadge lineId={lineId} color={color} textColor={textColor} height={height} />
    </g>
  );
};

const ThroughRunningNoticeText = ({ text, anchorEnd }: { text: string; anchorEnd: boolean }) => (
  <text
    x="0"
    y={throughRunningSpec.noticeFontSize}
    textAnchor={anchorEnd ? 'end' : 'start'}
    fontSize={`${throughRunningSpec.noticeFontSize}px`}
    style={zhTextStyle(undefined, '#000000')}
  >
    {text}
  </text>
);

const StationTextBlock = ({ showStationTypeIcons, station }: { showStationTypeIcons: boolean; station: StationItem }) => {
  const zhNameCondenseConfig = getZhCondense(station.chName);
  const stationTypeIcon = showStationTypeIcons ? getStationTypeIcon(station.type) : null;

  return (
    <g>
      <RouteZhNameRow
        chName={station.chName}
        condense={zhNameCondenseConfig}
        letterSpacing={zhNameCondenseConfig.letterSpacing}
        stationTypeIcon={stationTypeIcon}
      />
      <text x="0" y="80" textAnchor="middle" fontSize="20px" style={enTextStyle(1.2)}>
        {station.enName.toUpperCase()}
      </text>
    </g>
  );
};

const CurrentStationCardTextBlock = ({ showStationTypeIcons, station }: { showStationTypeIcons: boolean; station: StationItem }) => {
  const shouldCondenseZhName = station.chName.length >= 7;
  const zhNameCondenseConfig = getZhCondense(station.chName);
  const stationTypeIcon = showStationTypeIcons ? getStationTypeIcon(station.type) : null;
  const textColor = '#ffffff';

  return (
    <g>
      <RouteZhNameRow
        chName={station.chName}
        condense={zhNameCondenseConfig}
        fill={textColor}
        letterSpacing={shouldCondenseZhName ? zhNameCondenseConfig.letterSpacing : 3}
        stationTypeIcon={stationTypeIcon}
      />
      <text x="0" y="80" textAnchor="middle" fontSize="20px" style={enTextStyle(1, textColor)}>
        {station.enName.toUpperCase()}
      </text>
    </g>
  );
};

const CurrentStationCard = ({ placeAbove, showStationTypeIcons, station, onMeasured }: { placeAbove: boolean; showStationTypeIcons: boolean; station: StationItem; onMeasured?: () => void }) => {
  const textMeasureRef = useRef<SVGGElement | null>(null);
  const lastReportedBoxRef = useRef<{ x: number; y: number; width: number; height: number } | null>(null);
  const [textBox, setTextBox] = useState({ x: 0, y: 0, width: 182.5, height: 67 });
  const cardWidth = textBox.width + currentCardHorizontalPadding * 2;
  const cardHeight = textBox.height + currentCardTopPadding + currentCardBottomPadding;
  const cardX = -cardWidth / 2;
  const connectorY = placeAbove ? -currentCardConnectorHeight : 0;
  const cardY = placeAbove ? -(currentCardConnectorHeight + cardHeight) : currentCardConnectorHeight;
  const textTranslateX = -(textBox.x + textBox.width / 2);
  const textTranslateY = cardY + currentCardTopPadding - textBox.y;

  useLayoutEffect(() => {
    if (!textMeasureRef.current) {
      return;
    }

    const nextTextBox = textMeasureRef.current.getBBox();


    if (
      textBox.x === nextTextBox.x &&
      textBox.y === nextTextBox.y &&
      textBox.width === nextTextBox.width &&
      textBox.height === nextTextBox.height
    ) {
      return;
    }

    const nextBox = {
      x: nextTextBox.x,
      y: nextTextBox.y,
      width: nextTextBox.width,
      height: nextTextBox.height,
    };
    setTextBox(nextBox);

    const lastBox = lastReportedBoxRef.current;
    if (
      !lastBox ||
      lastBox.x !== nextBox.x ||
      lastBox.y !== nextBox.y ||
      lastBox.width !== nextBox.width ||
      lastBox.height !== nextBox.height
    ) {
      lastReportedBoxRef.current = nextBox;
      onMeasured?.();
    }
  }, [showStationTypeIcons, station.chName, station.enName, station.type, textBox, onMeasured]);

  return (
    <g>
      <rect x="-7.75" y={connectorY} width="15.5" height={currentCardConnectorHeight} fill={currentStationAccent} />
      <rect x={cardX} y={cardY} width={cardWidth} height={cardHeight} rx="16.5" fill={currentStationAccent} />

      <g transform={`translate(${textTranslateX} ${textTranslateY})`}>
        <g ref={textMeasureRef}>
          <CurrentStationCardTextBlock showStationTypeIcons={showStationTypeIcons} station={station} />
        </g>
      </g>
    </g>
  );
};

const getEndpointFill = (index: number, direction: 'l' | 'r', idColor: string, inactiveColor: string): string => {
  if (index === 0) {
    return direction === 'l' ? idColor : inactiveColor;
  }
  return direction === 'l' ? inactiveColor : idColor;
};

const getStationMarkerId = (isCurrent: boolean, isEndpoint: boolean, index: number): string => {
  if (isCurrent) {
    return `station-current-${index}`;
  }
  if (isEndpoint) {
    return `station-end-${index}`;
  }
  return `station-marker-${index}`;
};

const getTransferCircleDiameter = (isCurrent: boolean, isEndpoint: boolean): number => {
  if (isCurrent) {
    return currentInnerRadius * 2;
  }
  if (isEndpoint) {
    return endStationInnerRadius * 2;
  }
  return smallStationRadius * 2;
};

type RouteStationRowProps = Readonly<{
  station: StationItem;
  index: number;
  stnListLength: number;
  safeCurrentIndex: number;
  showStationTypeIcons: boolean;
  useCapsuleTransferMarkers: boolean;
  flipFirstStationVertical: boolean;
  transferIconSymbolId: string;
  getTransferStationIconColor: (index: number) => string;
  onCurrentCardMeasured: () => void;
  anchor: ReturnType<typeof useSvgPositioner>['anchor'];
}>;

const getVerticalCardConstraints = (placeAbove: boolean, anchorId: string, gap: number) =>
  placeAbove
    ? { bottom: { to: anchorId, edge: 'top' as const, gap } }
    : { top: { to: anchorId, edge: 'bottom' as const, gap } };

const RouteStationRow = ({
  station,
  index,
  stnListLength,
  safeCurrentIndex,
  showStationTypeIcons,
  useCapsuleTransferMarkers,
  flipFirstStationVertical,
  transferIconSymbolId,
  getTransferStationIconColor,
  onCurrentCardMeasured,
  anchor,
}: RouteStationRowProps) => {
  const isCurrent = index === safeCurrentIndex;
  const isEndpoint = index === 0 || index === stnListLength - 1;
  const placeAbove = (index % 2 === 0) !== flipFirstStationVertical;
  const stationPointId = `station-point-${index}`;
  const stationMarkerId = getStationMarkerId(isCurrent, isEndpoint, index);
  const transferIconAnchorId = `station-transfer-icon-${index}`;
  const useCapsule =
    useCapsuleTransferMarkers && station.transfer.length > 0 && !isCurrent && !isEndpoint;
  // 图标旋转 90° 后视觉宽度等于原高度，按 32 用户单位占位。
  const transferIconHeight = useCapsule ? 32 : getTransferCircleDiameter(isCurrent, isEndpoint) * 0.8;

  const labelAnchor = isCurrent
    ? anchor(
        `current-station-card-${index}`,
        <CurrentStationCard
          placeAbove={placeAbove}
          showStationTypeIcons={showStationTypeIcons}
          station={station}
          onMeasured={onCurrentCardMeasured}
        />,
        {
          centerX: { to: stationPointId, offset: 0 },
          ...(placeAbove
            ? { bottom: { to: stationPointId, edge: 'bottom', gap: 0.5 } }
            : { top: { to: stationPointId, edge: 'top', gap: 0.5 } }),
        },
      )
    : anchor(`station-label-${index}`, <StationTextBlock showStationTypeIcons={showStationTypeIcons} station={station} />, {
        centerX: { to: stationPointId, offset: 0 },
        ...(placeAbove
          ? { bottom: { to: 'route-line-reference', edge: 'top', gap: topLabelGap } }
          : { top: { to: 'route-line-reference', edge: 'bottom', gap: bottomLabelGap } }),
      });

  let transferBadgeAnchor = null;
  if (station.transfer.length > 0) {
    const labelAnchorId = isCurrent ? `current-station-card-${index}` : `station-label-${index}`;
    transferBadgeAnchor = anchor(`station-transfer-${index}`, <TransferBadgeGroup lines={station.transfer} />, {
      centerX: { to: labelAnchorId, offset: 0 },
      ...getVerticalCardConstraints(placeAbove, labelAnchorId, currentCardGap),
    });
  }

  return (
    <g key={station.id}>
      {!isCurrent && !isEndpoint
        ? anchor(stationMarkerId, useCapsule ? <CapsuleStationMarker /> : <StationMarker />, {
            centerX: { to: stationPointId, offset: 0 },
            centerY: { to: stationPointId, offset: 0 },
          })
        : null}

      {labelAnchor}

      {isCurrent
        ? anchor(stationMarkerId, <CurrentStationMarker />, {
            centerX: { to: stationPointId, offset: 0 },
            centerY: { to: stationPointId, offset: 0 },
          })
        : null}

      {station.transfer.length > 0
        ? anchor(
            transferIconAnchorId,
            <TransferStationIcon
              color={getTransferStationIconColor(index)}
              symbolId={transferIconSymbolId}
              targetHeight={transferIconHeight}
              rotateDeg={useCapsule ? 90 : 0}
            />,
            {
              centerX: { to: stationMarkerId, offset: 0 },
              centerY: { to: stationMarkerId, offset: 0 },
            },
          )
        : null}

      {transferBadgeAnchor}
    </g>
  );
};

export function RouteBadge({ data }: RouteBadgeProps) {
  const {
    currentStnId,
    direction,
    idColor,
    idTextColor,
    showStationTypeIcons,
    useCapsuleTransferMarkers,
    flipFirstStationVertical,
    throughIconHeight,
    totalLength,
    stnList,
    trainType,
    throughRunning,
  } = data;
  const { route: width, height } = getCanvasSizes(trainType);
  const [layoutRevision, setLayoutRevision] = useState(0);
  const handleCurrentCardMeasured = useCallback(() => {
    setLayoutRevision((value) => value + 1);
  }, []);
  const layoutKey = useMemo(() => ({ data, layoutRevision }), [data, layoutRevision]);
  const { anchor } = useSvgPositioner(width, height, layoutKey);
  const debugCase = getDebugCase();
  const transferIconSymbolId = useId().replaceAll(':', '');
  const currentIndex = stnList.findIndex((station) => station.id === currentStnId);
  const safeCurrentIndex = currentIndex === -1 ? 0 : currentIndex;
  const terminusIndex = direction === 'l' ? 0 : Math.max(stnList.length - 1, 0);
  const terminusPointId = `station-point-${terminusIndex}`;
  const endpointIndices = stnList.length > 0 ? [...new Set([0, stnList.length - 1])] : [];
  const segmentCount = Math.max(stnList.length - 1, 0);
  const lineLength = Math.max(0, totalLength);
  const stnDis = segmentCount === 0 ? 0 : lineLength / segmentCount;
  const inactiveColor = '#d9d9d9';
  const activeSegmentWidth = direction === 'l' ? safeCurrentIndex * stnDis : (stnList.length - 1 - safeCurrentIndex) * stnDis;
  const inactiveSegmentWidth = Math.max(0, lineLength - activeSegmentWidth);
  const hasThroughRunning = throughRunning !== null;
  const effectiveLineCenterY =
    lineCenterY + (hasThroughRunning ? throughRunningSpec.lineOffsetY : 0);
  const lineCenterYOffset = effectiveLineCenterY - height / 2;
  const routeContentOffsetX = direction === 'l' ? routeLayoutOffsetX : -routeLayoutOffsetX;
  const terminusMarkerRadius = currentIndex !== -1 && safeCurrentIndex === terminusIndex ? currentOuterRadius : endStationRadius;
  const arrowToTerminusGap = terminusMarkerRadius + directionArrowGap - 0.5;
  const segmentEndBlocks = throughRunning ? buildSegmentEndBlocks(throughRunning, stnList) : [];
  const segmentEndByStation = new Map<number, SegmentEndBlock[]>();
  for (const block of segmentEndBlocks) {
    const list = segmentEndByStation.get(block.stationIndex) ?? [];
    list.push(block);
    segmentEndByStation.set(block.stationIndex, list);
  }
  const throughNotice =
    throughRunning !== null
      ? formatThroughRunningNotice(throughRunning, stnList, currentStnId, direction)
      : null;
  const noticeAnchorEnd = direction === 'r';
  const markerCenterY = -throughIconHeight;
  const badgeHeight = throughRunningSpec.badgeHeight;
  const pairGap = throughRunningSpec.pairGap;
  const getTransferStationIconColor = (index: number) => {
    if (index === safeCurrentIndex) {
      return currentStationAccent;
    }

    const isAheadStation = direction === 'l' ? index < safeCurrentIndex : index > safeCurrentIndex;

    return isAheadStation ? transferIconColor : inactiveColor;
  };

  const wrapPreview = (svg: ReactElement) => (
    <div className="direction-badge-preview-wrap">
      {svg}
    </div>
  );

  return wrapPreview(
    <svg viewBox={`0 0 ${width} ${height}`} className="badge-svg" role="img" aria-label="线路牌">
      <defs>
        <symbol id={transferIconSymbolId} viewBox={`${transferIconViewBoxX} 0 ${transferIconViewBoxWidth} ${transferIconViewBoxHeight}`}>
          <path fill="currentColor" d={transferIconPath} />
        </symbol>
      </defs>

      {debugCase === 'svg-missing-target' ? (
        anchor('debug-missing-target', <rect width="1" height="1" fill="transparent" />, {
          left: { to: 'debug-target-that-does-not-exist', edge: 'left', gap: 0 },
        })
      ) : null}
      {debugCase === 'svg-cycle' ? (
        <>
          {anchor('debug-cycle-a', <rect width="1" height="1" fill="transparent" />, {
            left: { to: 'debug-cycle-b', edge: 'left', gap: 0 },
          })}
          {anchor('debug-cycle-b', <rect width="1" height="1" fill="transparent" />, {
            left: { to: 'debug-cycle-a', edge: 'left', gap: 0 },
          })}
        </>
      ) : null}
      <rect x="0" y="0" width={width} height={height} fill="#ffffff" />
      <rect x="0" y="642.5" width={width} height="157.5" fill={idColor} />

      {anchor('station-point-0', <StationAnchorPoint />, {
        centerX: -lineLength / 2 + routeContentOffsetX,
        centerY: lineCenterYOffset,
      })}

      {direction === 'l'
        ? anchor('direction-arrow', <DirectionArrow direction="l" />, {
            right: { to: terminusPointId, edge: 'left', gap: arrowToTerminusGap },
            centerY: { to: terminusPointId, offset: 0 },
          })
        : anchor('direction-arrow', <DirectionArrow direction="r" />, {
            left: { to: terminusPointId, edge: 'right', gap: arrowToTerminusGap },
            centerY: { to: terminusPointId, offset: 0 },
          })}

      {stnList.slice(1).map((station, index) =>
        anchor(`station-point-${index + 1}`, <StationAnchorPoint />, {
          centerX: { to: `station-point-${index}`, offset: stnDis },
          centerY: { to: `station-point-${index}`, offset: 0 },
        }),
      )}

      {anchor('route-line-reference', <RouteLineReference width={lineLength} />, {
        left: { to: 'station-point-0', edge: 'left', gap: 0.5 },
        centerY: { to: 'station-point-0', offset: 0 },
      })}

      {activeSegmentWidth > 0
        ? anchor('route-line-active', <RouteLineSegment color={idColor} width={activeSegmentWidth} />, {
            left:
              direction === 'l'
                ? { to: 'station-point-0', edge: 'left', gap: 0.5 }
                : { to: `station-point-${safeCurrentIndex}`, edge: 'left', gap: 0.5 },
            centerY: { to: 'station-point-0', offset: 0 },
          })
        : null}

      {inactiveSegmentWidth > 0
        ? anchor('route-line-inactive', <RouteLineSegment color={inactiveColor} width={inactiveSegmentWidth} />, {
            left:
              direction === 'l'
                ? { to: `station-point-${safeCurrentIndex}`, edge: 'left', gap: 0.5 }
                : { to: 'station-point-0', edge: 'left', gap: 0.5 },
            centerY: { to: 'station-point-0', offset: 0 },
          })
        : null}

      {endpointIndices.map((index) => {
        if (index === safeCurrentIndex) {
          return null;
        }

        const fill = getEndpointFill(index, direction, idColor, inactiveColor);

        return anchor(`station-end-${index}`, <EndStationMarker fill={fill} />, {
          centerX: { to: `station-point-${index}`, offset: 0 },
          centerY: { to: `station-point-${index}`, offset: 0 },
        });
      })}

      {stnList.map((station, index) => (
        <RouteStationRow
          key={station.id}
          station={station}
          index={index}
          stnListLength={stnList.length}
          safeCurrentIndex={safeCurrentIndex}
          showStationTypeIcons={showStationTypeIcons}
          useCapsuleTransferMarkers={useCapsuleTransferMarkers}
          flipFirstStationVertical={flipFirstStationVertical}
          transferIconSymbolId={transferIconSymbolId}
          getTransferStationIconColor={getTransferStationIconColor}
          onCurrentCardMeasured={handleCurrentCardMeasured}
          anchor={anchor}
        />
      ))}

      {[...segmentEndByStation.entries()].flatMap(([stationIndex, blocks]) => {
        const stationPointId = `station-point-${stationIndex}`;
        const markerY = {
          centerY: { to: stationPointId, offset: markerCenterY },
        } as const;

        if (blocks.length === 1) {
          const block = blocks[0]!;
          if (getLineIdWidth(block.lineId, badgeHeight) === null) {
            return [];
          }
          const pointingLeft = block.side === 'towardStart';
          const chevronGap = isTwoDigitLineId(block.lineId)
            ? throughRunningSpec.gap2digits
            : throughRunningSpec.gap1digit;
          const badgeId = `segment-end-badge-${stationIndex}`;
          const chevronColor = idColor;

          return [
            anchor(badgeId, <SegmentEndBadge lineId={block.lineId} color={idColor} textColor={idTextColor} />, {
              centerX: { to: stationPointId, offset: 0 },
              ...markerY,
            }),
            anchor(
              `segment-end-chevron-${stationIndex}`,
              <ThroughChevronStack color={chevronColor} pointingLeft={pointingLeft} />,
              {
                ...(pointingLeft
                  ? { right: { to: badgeId, edge: 'left', gap: chevronGap } }
                  : { left: { to: badgeId, edge: 'right', gap: chevronGap } }),
                ...markerY,
              },
            ),
          ];
        }

        const startBlock = blocks.find((block) => block.side === 'towardStart');
        const endBlock = blocks.find((block) => block.side === 'towardEnd');
        if (!startBlock || !endBlock) {
          return [];
        }
        if (
          getLineIdWidth(startBlock.lineId, badgeHeight) === null ||
          getLineIdWidth(endBlock.lineId, badgeHeight) === null
        ) {
          return [];
        }

        const startBadgeId = `segment-end-badge-${stationIndex}-start`;
        const endBadgeId = `segment-end-badge-${stationIndex}-end`;
        const startChevronGap = isTwoDigitLineId(startBlock.lineId)
          ? throughRunningSpec.gap2digits
          : throughRunningSpec.gap1digit;
        const endChevronGap = isTwoDigitLineId(endBlock.lineId)
          ? throughRunningSpec.gap2digits
          : throughRunningSpec.gap1digit;

        return [
          anchor(startBadgeId, <SegmentEndBadge lineId={startBlock.lineId} color={idColor} textColor={idTextColor} />, {
            right: { to: stationPointId, edge: 'left', gap: pairGap / 2 },
            ...markerY,
          }),
          anchor(endBadgeId, <SegmentEndBadge lineId={endBlock.lineId} color={idColor} textColor={idTextColor} />, {
            left: { to: stationPointId, edge: 'left', gap: pairGap / 2 },
            ...markerY,
          }),
          anchor(
            `segment-end-chevron-${stationIndex}-start`,
            <ThroughChevronStack color={idColor} pointingLeft />,
            {
              right: { to: startBadgeId, edge: 'left', gap: startChevronGap },
              ...markerY,
            },
          ),
          anchor(
            `segment-end-chevron-${stationIndex}-end`,
            <ThroughChevronStack color={idColor} pointingLeft={false} />,
            {
              left: { to: endBadgeId, edge: 'right', gap: endChevronGap },
              ...markerY,
            },
          ),
        ];
      })}

      {throughNotice
        ? anchor(
            'through-running-notice',
            <ThroughRunningNoticeText text={throughNotice} anchorEnd={noticeAnchorEnd} />,
            noticeAnchorEnd
              ? {
                  right: throughRunningSpec.noticeInsetX,
                  top: throughRunningSpec.noticeBaselineY - throughRunningSpec.noticeFontSize,
                }
              : {
                  left: throughRunningSpec.noticeInsetX,
                  top: throughRunningSpec.noticeBaselineY - throughRunningSpec.noticeFontSize,
                },
          )
        : null}
    </svg>,
  );
}



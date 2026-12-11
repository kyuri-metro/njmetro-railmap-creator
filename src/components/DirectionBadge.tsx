import type { CSSProperties, ReactElement } from 'react';
import { getStationCondenseFromTier } from '../badge/direction/text';
import { resolveCondense } from '../badge/direction/fit';
import {
  anchors,
  arrow,
  chrome,
  gaps,
  labelText,
  lineBadge,
  margins,
  defaultLetterSpacing,
  stationNameTextLayout,
  terminus,
  type StackedTextLayout,
} from '../badge/direction/layout';
import type { GeneratorState } from '../features/generatorSlice';
import { sansLatin, sansZh } from '../badge/common/fonts';
import { getCanvasSizes } from '../badge/common/canvas';
import {
  formatThroughRunningNotice,
  resolveSegmentIndexForNextStation,
  resolveSegmentTerminusStation,
} from '../features/throughRunning';
import { throughRunningSpec } from '../badge/route/layout';
import { LineIdBadge } from './LineIdBadge';
import { useSvgPositioner } from './svgPositioning';

type DirectionBadgeProps = {
  data: GeneratorState;
};

const zhTextStyle = (letterSpacing?: number): CSSProperties => ({
  fontFamily: sansZh,
  fill: '#000000',
  letterSpacing: letterSpacing !== undefined ? `${letterSpacing}px` : undefined,
});

const enTextStyle = (letterSpacing?: number): CSSProperties => ({
  fontFamily: sansLatin,
  fill: '#000000',
  letterSpacing: letterSpacing !== undefined ? `${letterSpacing}px` : undefined,
});

const Arrow = ({ direction }: { direction: 'l' | 'r' }) => {
  const rotation = direction === 'l' ? 0 : 180;
  const translateX = direction === 'l' ? 0 : arrow.width;
  const translateY = direction === 'l' ? 0 : arrow.rightwardTranslateY;

  return (
    <g transform={`translate(${translateX} ${translateY}) rotate(${rotation})`}>
      <path d={arrow.path} fill="#000000" />
    </g>
  );
};

const ToLabelBlock = () => {
  const { zh, en } = labelText.to;

  return (
    <g>
      <text fontSize={`${zh.fontSize}px`} x={zh.x} y={zh.y} style={zhTextStyle(zh.letterSpacing)}>
        往
      </text>
      <text fontSize={`${en.fontSize}px`} x={en.x} y={en.y} style={enTextStyle(en.letterSpacing)}>
        To
      </text>
    </g>
  );
};

const StationNameBlock = ({
  enName,
  stationName,
  zhTier,
  enTier,
  defaultZhLetterSpacing,
  defaultEnLetterSpacing,
  layout,
}: {
  enName: string;
  stationName: string;
  zhTier: number;
  enTier: number;
  defaultZhLetterSpacing: number;
  defaultEnLetterSpacing: number;
  layout: StackedTextLayout;
}) => {
  const zhCondense = getStationCondenseFromTier(defaultZhLetterSpacing, 'zh', zhTier);
  const enCondense = getStationCondenseFromTier(defaultEnLetterSpacing, 'en', enTier);

  const zhText = (
    <text
      fontSize={layout.zhFontSize}
      x="0"
      y={layout.zhBaselineY}
      style={zhTextStyle(zhCondense.letterSpacing)}
    >
      {stationName}
    </text>
  );

  const enText = (
    <text
      fontSize={layout.enFontSize}
      x="0"
      y={layout.enBaselineY}
      style={enTextStyle(enCondense.letterSpacing)}
    >
      {enName.toUpperCase()}
    </text>
  );

  return (
    <g>
      {zhCondense.transform ? <g transform={zhCondense.transform}>{zhText}</g> : zhText}
      {enCondense.transform ? <g transform={enCondense.transform}>{enText}</g> : enText}
    </g>
  );
};

const LineNameBlock = ({ lineId }: { lineId: string }) => {
  const layout = stationNameTextLayout.to;
  const { zh, en } = labelText.lineName;

  return (
    <g>
      <text fontSize={layout.zhFontSize} x="0" y={layout.zhBaselineY} style={zhTextStyle(zh.letterSpacing)}>
        号线
      </text>
      <text fontSize={layout.enFontSize} x="0" y={layout.enBaselineY} style={enTextStyle(en.letterSpacing)}>
        {`Line ${lineId}`}
      </text>
    </g>
  );
};

const TerminusLabelBlock = () => {
  const layout = stationNameTextLayout.to;
  const { zh, en } = labelText.terminus;

  return (
    <g>
      <text
        fontSize={layout.zhFontSize}
        x="0"
        y={layout.zhBaselineY}
        textAnchor="middle"
        style={zhTextStyle(zh.letterSpacing)}
      >
        终点站
      </text>
      <text
        fontSize={layout.enFontSize}
        x="0"
        y={layout.enBaselineY}
        textAnchor="middle"
        style={enTextStyle(en.letterSpacing)}
      >
        Terminus
      </text>
    </g>
  );
};

const NextLabelBlock = () => {
  const { zh, en } = labelText.next;

  return (
    <g>
      <text fontSize={`${zh.fontSize}px`} x={zh.x} y={zh.y} style={zhTextStyle(zh.letterSpacing)}>
        下一站
      </text>
      <text fontSize={`${en.fontSize}px`} x={en.x} y={en.y} style={enTextStyle(en.letterSpacing)}>
        Next Station
      </text>
    </g>
  );
};

const NextStationNameBlock = ({
  enName,
  stationName,
  zhTier,
  enTier,
}: {
  enName: string;
  stationName: string;
  zhTier: number;
  enTier: number;
}) => (
  <StationNameBlock
    enName={enName}
    stationName={stationName}
    zhTier={zhTier}
    enTier={enTier}
    defaultZhLetterSpacing={defaultLetterSpacing.nextZh}
    defaultEnLetterSpacing={defaultLetterSpacing.nextEn}
    layout={stationNameTextLayout.next}
  />
);

const resolveNextIndex = (currentIndex: number, direction: 'l' | 'r'): number => {
  if (currentIndex === -1) {
    return -1;
  }
  return direction === 'r' ? currentIndex + 1 : currentIndex - 1;
};

export function DirectionBadge({ data }: DirectionBadgeProps) {
  const { stnList, currentStnId, direction, idColor, idTextColor, lineId, trainType, throughRunning } = data;
  const { direction: canvasWidth, height: canvasHeight } = getCanvasSizes(trainType);
  const { anchor } = useSvgPositioner(canvasWidth, canvasHeight, data);

  const isRightward = direction === 'r';

  const currentIndex = stnList.findIndex((station) => station.id === currentStnId);
  const nextIndex = resolveNextIndex(currentIndex, direction);
  const nextStation = stnList[nextIndex] ?? stnList[currentIndex] ?? null;
  const isTerminus =
    currentIndex !== -1 && ((direction === 'r' && currentIndex === stnList.length - 1) || (direction === 'l' && currentIndex === 0));

  let displayLineId = lineId;
  let toStation = direction === 'r' ? stnList.at(-1) : stnList[0];

  if (throughRunning && nextIndex !== -1 && !isTerminus) {
    const segmentIndex = resolveSegmentIndexForNextStation(nextIndex, direction, throughRunning, stnList);
    displayLineId = throughRunning.segments[segmentIndex]?.lineId ?? lineId;
    toStation = resolveSegmentTerminusStation(segmentIndex, direction, throughRunning, stnList) ?? toStation;
  }

  const throughNotice =
    throughRunning !== null
      ? formatThroughRunningNotice(throughRunning, stnList, currentStnId, direction, {
          includeRideSuffix: !isTerminus,
        })
      : null;
  const noticeAnchorEnd = direction === 'r';

  const wrapPreview = (svg: ReactElement) => (
    <div className="direction-badge-preview-wrap">{svg}</div>
  );

  const safeToStation = toStation ?? { chName: '请添加站点', enName: 'Please add a station' };
  const safeNextStation = nextStation ?? { chName: '请添加站点', enName: 'Please add a station' };

  const noticeAnchor =
    throughNotice !== null
      ? anchor(
          'through-running-notice',
          <text
            x="0"
            y={throughRunningSpec.noticeFontSize}
            textAnchor={noticeAnchorEnd ? 'end' : 'start'}
            fontSize={`${throughRunningSpec.noticeFontSize}px`}
            style={{ ...zhTextStyle(), fill: '#000000' }}
          >
            {throughNotice}
          </text>,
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
      : null;

  if (isTerminus) {
    return wrapPreview(
      <svg
        viewBox={`0 0 ${canvasWidth} ${canvasHeight}`}
        className="badge-svg"
        role="img"
        aria-label="终点站方向牌"
      >
        <rect id="white-background" x="0" y="0" width={canvasWidth} height={canvasHeight} fill="white" />
        <rect
          id="button-line"
          x="0"
          y={canvasHeight - chrome.buttonLineHeight}
          width={canvasWidth}
          height={chrome.buttonLineHeight}
          fill={idColor}
        />

        {anchor('line-badge', <LineIdBadge lineId={lineId} color={idColor} textColor={idTextColor} height={lineBadge.height} />, {
          left: terminus.lineBadgeLeft,
          top: lineBadge.top,
        })}

        {anchor('line-name', <LineNameBlock lineId={lineId} />, {
          left: { to: 'line-badge', edge: 'right', gap: gaps.lineBadge },
          top: terminus.lineNameTop,
        })}

        {anchor('terminus-label', <TerminusLabelBlock />, {
          right: { edge: 'right', gap: terminus.terminusLabelRightGap },
          top: terminus.terminusLabelTop,
        })}

        {noticeAnchor}
      </svg>,
    );
  }

  const condenseTiers = resolveCondense({
    direction,
    lineId: displayLineId,
    canvasWidth,
    toStation: safeToStation,
    nextStation: safeNextStation,
  }).tiers;

  return wrapPreview(
    <svg
      viewBox={`0 0 ${canvasWidth} ${canvasHeight}`}
      className="badge-svg"
      role="img"
      aria-label="方向牌"
    >
      <rect id="white-background" x="0" y="0" width={canvasWidth} height={canvasHeight} fill="white" />
      <rect
        id="button-line"
        x="0"
        y={canvasHeight - chrome.buttonLineHeight}
        width={canvasWidth}
        height={chrome.buttonLineHeight}
        fill={idColor}
      />

      {isRightward
        ? anchor('next-label', <NextLabelBlock />, {
            left: margins.left,
            top: anchors.nextLabelTop,
          })
        : anchor('arrow', <Arrow direction={direction} />, {
            left: margins.left,
            top: anchors.arrowTop,
          })}

      {isRightward
        ? anchor(
            'next-station-name',
            <NextStationNameBlock
              enName={safeNextStation.enName}
              stationName={safeNextStation.chName}
              zhTier={condenseTiers.nextZh}
              enTier={condenseTiers.nextEn}
            />,
            {
              left: { to: 'next-label', edge: 'right', gap: gaps.nextSection },
              top: anchors.nextStationTop,
            },
          )
        : anchor('line-badge', <LineIdBadge lineId={displayLineId} color={idColor} textColor={idTextColor} height={lineBadge.height} />, {
            left: { to: 'arrow', edge: 'right', gap: gaps.arrow },
            top: lineBadge.top,
          })}

      {isRightward
        ? anchor('line-badge', <LineIdBadge lineId={displayLineId} color={idColor} textColor={idTextColor} height={lineBadge.height} />, {
            right: { to: 'to-label', edge: 'left', gap: gaps.lineBadge },
            top: lineBadge.top,
          })
        : anchor('to-label', <ToLabelBlock />, {
            left: { to: 'line-badge', edge: 'right', gap: gaps.lineBadge },
            top: anchors.toLabelTop,
          })}

      {anchor(
        'to-station-name',
        <StationNameBlock
          enName={safeToStation.enName}
          stationName={safeToStation.chName}
          zhTier={condenseTiers.toZh}
          enTier={condenseTiers.toEn}
          defaultZhLetterSpacing={defaultLetterSpacing.toZh}
          defaultEnLetterSpacing={defaultLetterSpacing.toEn}
          layout={stationNameTextLayout.to}
        />,
        isRightward
          ? {
              right: { to: 'arrow', edge: 'left', gap: gaps.arrow },
              top: anchors.toStationTop,
            }
          : {
              left: { to: 'to-label', edge: 'right', gap: gaps.stationLabel },
              top: anchors.toStationTop,
            },
      )}

      {isRightward
        ? anchor('to-label', <ToLabelBlock />, {
            right: { to: 'to-station-name', edge: 'left', gap: gaps.stationLabel },
            top: anchors.toLabelTop,
          })
        : anchor('next-label', <NextLabelBlock />, {
            right: { to: 'next-station-name', edge: 'left', gap: gaps.nextSection },
            top: anchors.nextLabelTop,
          })}

      {isRightward
        ? anchor('arrow', <Arrow direction={direction} />, { right: margins.right, top: anchors.arrowTop })
        : anchor(
            'next-station-name',
            <NextStationNameBlock
              enName={safeNextStation.enName}
              stationName={safeNextStation.chName}
              zhTier={condenseTiers.nextZh}
              enTier={condenseTiers.nextEn}
            />,
            {
              right: margins.right,
              top: anchors.nextStationTop,
            },
          )}

      {noticeAnchor}
    </svg>,
  );
}




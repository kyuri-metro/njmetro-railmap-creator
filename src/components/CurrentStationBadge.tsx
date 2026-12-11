import type { CSSProperties } from 'react';
import { getCurrentStationBadgeEnCondense, getCurrentStationBadgeZhCondense } from '../badge/current/text';
import { enText, stripe, zhText } from '../badge/current/layout';
import type { GeneratorState } from '../features/generatorSlice';
import { sansLatinFontStack, sansZhFontStack } from '../badge/common/fonts';
import { getBadgeCanvasSizes } from '../badge/common/canvas';

type CurrentStationBadgeProps = Readonly<{
  data: GeneratorState;
}>;

const zhTextStyle = (letterSpacing?: number): CSSProperties => ({
  fontFamily: sansZhFontStack,
  fill: '#000000',
  letterSpacing: letterSpacing !== undefined ? `${letterSpacing}px` : undefined,
});

const enTextStyle = (letterSpacing?: number): CSSProperties => ({
  fontFamily: sansLatinFontStack,
  fill: '#000000',
  letterSpacing: letterSpacing !== undefined ? `${letterSpacing}px` : undefined,
});

export function CurrentStationBadge({ data }: CurrentStationBadgeProps) {
  const { stnList, currentStnId, idColor, trainType } = data;
  const { currentStation: width, height } = getBadgeCanvasSizes(trainType);
  const currentStation = stnList.find((station) => station.id === currentStnId) ?? stnList[0] ?? null;
  const safeStation = currentStation ?? {
    chName: '请添加站点',
    enName: 'Please add a station',
  };
  const zhCondense = getCurrentStationBadgeZhCondense(safeStation.chName, 13);
  const enCondense = getCurrentStationBadgeEnCondense(safeStation.enName, 3);

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="badge-svg" role="img" aria-label="当前站贴纸">
      <rect x="0" y="0" width={width} height={height} fill="#ffffff" />
      <rect x="0" y={stripe.y} width={width} height={stripe.height} fill={idColor} />

      <g transform={`translate(${width / 2} ${zhText.baselineY})`}>
        <text
          x="0"
          y="0"
          textAnchor="middle"
          fontSize={`${zhText.fontSize}px`}
          style={zhTextStyle(zhCondense.letterSpacing)}
          transform={zhCondense.transform}
        >
          {safeStation.chName}
        </text>
      </g>
      <g transform={`translate(${width / 2} ${enText.baselineY})`}>
        <text
          x="0"
          y="0"
          textAnchor="middle"
          fontSize={`${enText.fontSize}px`}
          style={enTextStyle(enCondense.letterSpacing)}
          transform={enCondense.transform}
        >
          {safeStation.enName.toUpperCase()}
        </text>
      </g>
    </svg>
  );
}




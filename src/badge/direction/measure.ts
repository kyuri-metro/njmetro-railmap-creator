import { measureBadgeTextWidth, measureSvgGroupWidth } from '../common/measureText';
import { sansLatinFontStack, sansZhFontStack } from '../common/fonts';
import { directionBadgeLabelText, directionBadgeStationNameText } from './layout';

const appendMeasuredLabelLine = (
  group: SVGGElement,
  spec: { fontSize: number; x: number; y: number; letterSpacing: number },
  fontFamily: string,
  text: string,
) => {
  const textNode = document.createElementNS('http://www.w3.org/2000/svg', 'text');
  textNode.setAttribute('font-size', `${spec.fontSize}px`);
  textNode.setAttribute('x', `${spec.x}`);
  textNode.setAttribute('y', `${spec.y}`);
  textNode.setAttribute('font-family', fontFamily);
  textNode.setAttribute('style', `letter-spacing: ${spec.letterSpacing}px`);
  textNode.textContent = text;
  group.append(textNode);
};

export const measureDirectionToLabelWidth = () => {
  const { zh, en } = directionBadgeLabelText.to;

  return measureSvgGroupWidth((group) => {
    appendMeasuredLabelLine(group, zh, sansZhFontStack, '往');
    appendMeasuredLabelLine(group, en, sansLatinFontStack, 'To');
  });
};

export const measureDirectionNextLabelWidth = () => {
  const { zh, en } = directionBadgeLabelText.next;

  return measureSvgGroupWidth((group) => {
    appendMeasuredLabelLine(group, zh, sansZhFontStack, '下一站');
    appendMeasuredLabelLine(group, en, sansLatinFontStack, 'Next Station');
  });
};

export const directionStationZhFontSize = directionBadgeStationNameText.zhFontSize;
export const directionStationEnFontSize = directionBadgeStationNameText.enFontSize;

export const measureDirectionStationZhWidth = (text: string, letterSpacing: number, scaleX: number) =>
  measureBadgeTextWidth(text, sansZhFontStack, directionStationZhFontSize, letterSpacing, scaleX);

export const measureDirectionStationEnWidth = (text: string, letterSpacing: number, scaleX: number) =>
  measureBadgeTextWidth(text.toUpperCase(), sansLatinFontStack, directionStationEnFontSize, letterSpacing, scaleX);



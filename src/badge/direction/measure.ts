import { measureTextWidth, measureGroupWidth } from '../common/measureText';
import { sansLatin, sansZh } from '../common/fonts';
import { labelText, stationNameText } from './layout';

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

export const measureToLabelWidth = () => {
  const { zh, en } = labelText.to;

  return measureGroupWidth((group) => {
    appendMeasuredLabelLine(group, zh, sansZh, '往');
    appendMeasuredLabelLine(group, en, sansLatin, 'To');
  });
};

export const measureNextLabelWidth = () => {
  const { zh, en } = labelText.next;

  return measureGroupWidth((group) => {
    appendMeasuredLabelLine(group, zh, sansZh, '下一站');
    appendMeasuredLabelLine(group, en, sansLatin, 'Next Station');
  });
};

export const stationZhFontSize = stationNameText.zhFontSize;
export const stationEnFontSize = stationNameText.enFontSize;

export const measureStationZhWidth = (text: string, letterSpacing: number, scaleX: number) =>
  measureTextWidth(text, sansZh, stationZhFontSize, letterSpacing, scaleX);

export const measureStationEnWidth = (text: string, letterSpacing: number, scaleX: number) =>
  measureTextWidth(text.toUpperCase(), sansLatin, stationEnFontSize, letterSpacing, scaleX);



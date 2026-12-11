import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('./measure', () => ({
  measureNextLabelWidth: vi.fn(() => 100),
  measureStationEnWidth: vi.fn(),
  measureStationZhWidth: vi.fn(),
  measureToLabelWidth: vi.fn(() => 120),
}));

vi.mock('../common/lineId', () => ({
  getLineIdWidth: vi.fn(() => 280),
}));

vi.mock('./debug', () => ({
  logSnapshot: vi.fn(),
}));

import { getLineIdWidth } from '../common/lineId';
import { resolveCondense } from './fit';
import {
  measureStationEnWidth,
  measureStationZhWidth,
} from './measure';
import { getCanvasSizes } from '../common/canvas';

const aDirectionCanvasWidth = getCanvasSizes('a').direction;

describe('resolveCondense', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getLineIdWidth).mockReturnValue(280);
    vi.mocked(measureStationZhWidth).mockImplementation(
      (name: string, _ls: number, scaleX: number) => name.length * 80 * scaleX,
    );
    vi.mocked(measureStationEnWidth).mockImplementation(
      (name: string, _ls: number, scaleX: number) => name.length * 20 * scaleX,
    );
  });

  it('keeps initial tiers when content already fits', () => {
    const result = resolveCondense({
      direction: 'l',
      lineId: '3',
      canvasWidth: aDirectionCanvasWidth,
      toStation: { chName: '甲', enName: 'A' },
      nextStation: { chName: '乙', enName: 'B' },
    });

    expect(result.tiers).toEqual({
      toZh: 0,
      toEn: 0,
      nextZh: 0,
      nextEn: 0,
    });
  });

  it('raises tiers via the greedy loop when width overflows', () => {
    vi.mocked(measureStationZhWidth).mockImplementation(
      (_name: string, _ls: number, scaleX: number) => 1600 * scaleX,
    );
    vi.mocked(measureStationEnWidth).mockImplementation(
      (_name: string, _ls: number, scaleX: number) => 1400 * scaleX,
    );

    const result = resolveCondense({
      direction: 'l',
      lineId: '3',
      canvasWidth: aDirectionCanvasWidth,
      toStation: { chName: '甲', enName: 'Alpha' },
      nextStation: { chName: '乙', enName: 'Beta' },
    });

    const raised =
      result.tiers.toZh + result.tiers.toEn + result.tiers.nextZh + result.tiers.nextEn;

    expect(raised).toBeGreaterThan(0);
  });

  it('starts Chinese names of length >= 7 at tier 1', () => {
    const result = resolveCondense({
      direction: 'r',
      lineId: '1',
      canvasWidth: aDirectionCanvasWidth,
      toStation: { chName: '一二三四五六七', enName: 'Short' },
      nextStation: { chName: '甲', enName: 'B' },
    });

    expect(result.tiers.toZh).toBe(1);
  });

  it('returns initial tiers when measured widths are zero', () => {
    vi.mocked(measureStationZhWidth).mockReturnValue(0);
    vi.mocked(measureStationEnWidth).mockReturnValue(0);

    const result = resolveCondense({
      direction: 'l',
      lineId: '3',
      canvasWidth: aDirectionCanvasWidth,
      toStation: { chName: '甲', enName: 'A' },
      nextStation: { chName: '乙', enName: 'B' },
    });

    expect(result.tiers.toZh).toBe(0);
  });
});


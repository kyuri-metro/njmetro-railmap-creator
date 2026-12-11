import { describe, expect, it } from 'vitest';
import {
  getCanvasSizes,
  isTrainType,
} from './canvas';
import { adjustTotalLengthForTrainTypeChange } from '../../features/trainType';

describe('badge/common/canvas', () => {
  it('exposes canvas widths per train type', () => {
    expect(getCanvasSizes('a')).toEqual({
      currentStation: 3322,
      direction: 3972,
      route: 7412,
      height: 800,
    });
    expect(getCanvasSizes('b').route).toBe(getCanvasSizes('b').direction);
    expect(getCanvasSizes('b-long').route).toBe(
      getCanvasSizes('b').direction + getCanvasSizes('b').currentStation,
    );
    expect(getCanvasSizes('suburban-d')).toEqual({
      currentStation: 2730,
      direction: 5100,
      route: 5120,
      height: 800,
    });
  });

  it('adjusts totalLength by route canvas delta and clamps at 0', () => {
    const aRoute = getCanvasSizes('a').route;
    const bRoute = getCanvasSizes('b').route;
    const bLongRoute = getCanvasSizes('b-long').route;

    expect(adjustTotalLengthForTrainTypeChange('a', 'b', 6550)).toBe(6550 + (bRoute - aRoute));
    expect(adjustTotalLengthForTrainTypeChange('b', 'b-long', 3740)).toBe(3740 + (bLongRoute - bRoute));
    expect(adjustTotalLengthForTrainTypeChange('a', 'b', 100)).toBe(0);
    expect(adjustTotalLengthForTrainTypeChange('a', 'a', 6550)).toBe(6550);
  });

  it('validates train type tokens', () => {
    expect(isTrainType('a')).toBe(true);
    expect(isTrainType('suburban-d')).toBe(true);
    expect(isTrainType('c')).toBe(false);
    expect(isTrainType(1)).toBe(false);
  });

  it('feeds A-type layout reference canvases', async () => {
    const { canvas: directionCanvas } = await import('../direction/layout');
    const { canvas: routeCanvas } = await import('../route/layout');
    const a = getCanvasSizes('a');

    expect(directionCanvas).toEqual({ width: a.direction, height: a.height });
    expect(routeCanvas).toEqual({ width: a.route, height: a.height });
  });
});








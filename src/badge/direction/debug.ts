import type { DirectionLayoutConstraintSnapshot } from './layout';
import type { CondenseMove, CondenseState, LineKey } from './text';

const DEBUG_PREFIX = '[direction-condense]';

export const isDebugEnabled = () => import.meta.env.DEV;

export const logDebug = (message: string, payload?: unknown) => {
  if (!isDebugEnabled()) {
    return;
  }

  if (payload === undefined) {
    console.debug(DEBUG_PREFIX, message);
    return;
  }

  console.debug(DEBUG_PREFIX, message, payload);
};

export type DebugSnapshot = {
  direction: 'l' | 'r';
  lineBadgeWidth: number;
  names: Record<LineKey, string>;
  totalWidth: number;
  constraints: DirectionLayoutConstraintSnapshot;
  initialTiers: CondenseState;
  finalTiers: CondenseState;
  lineWidths: Record<LineKey, number>;
  maxTiers: Record<LineKey, number>;
  greedySteps: Array<{ step: number; move: CondenseMove; totalWidth: number }>;
  stoppedBecause: 'fits' | 'no-candidates' | 'no-improvement';
};

export const logSnapshot = (snapshot: DebugSnapshot) => {
  if (!isDebugEnabled()) {
    return;
  }

  logDebug('resolve snapshot', snapshot);

  if (!snapshot.constraints.fits && snapshot.stoppedBecause === 'no-candidates') {
    logDebug('still overlapping but all lines are already at the greedy tier cap', {
      maxTiers: snapshot.maxTiers,
      finalTiers: snapshot.finalTiers,
      constraints: snapshot.constraints,
    });
  }

  if (!snapshot.constraints.fits && snapshot.stoppedBecause === 'no-improvement') {
    logDebug('still overlapping but no candidate would reduce total width', {
      totalWidth: snapshot.totalWidth,
      constraints: snapshot.constraints,
      finalTiers: snapshot.finalTiers,
    });
  }
};

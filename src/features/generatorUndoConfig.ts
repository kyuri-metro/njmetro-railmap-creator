import type { UnknownAction } from '@reduxjs/toolkit';
import {
  patchStationName,
  setIdColor,
  setIdTextColor,
  setLineId,
  setThroughIconHeight,
  setTotalLength,
  updateStation,
  type PatchStationNamePayload,
  type StationItem,
} from './generatorSlice';

/** Consecutive same-base-key edits within this window share one undo step. */
export const GENERATOR_UNDO_GROUP_MS = 800;

/** Scalar generator fields that group by action type (with time window). */
export const generatorUndoGroupByTypes = [
  setTotalLength.type,
  setThroughIconHeight.type,
  setLineId.type,
  setIdColor.type,
  setIdTextColor.type,
] as const;

const scalarGroupByTypeSet = new Set<string>(generatorUndoGroupByTypes);

export const getGeneratorUndoGroupBaseKey = (action: UnknownAction): string | null => {
  if (action.type === patchStationName.type) {
    const payload = action.payload as PatchStationNamePayload;
    return `patchStationName:${payload.id}:${payload.field}`;
  }

  if (action.type === updateStation.type) {
    const payload = action.payload as StationItem;
    return `updateStation:${payload.id}`;
  }

  if (scalarGroupByTypeSet.has(action.type)) {
    return action.type;
  }

  return null;
};

type CreateGeneratorUndoGroupByOptions = {
  now?: () => number;
  windowMs?: number;
};

/**
 * Returns a redux-undo `groupBy` that merges consecutive edits with the same
 * base key only while they arrive within `windowMs`.
 */
export const createGeneratorUndoGroupBy = (options: CreateGeneratorUndoGroupByOptions = {}) => {
  const now = options.now ?? Date.now;
  const windowMs = options.windowMs ?? GENERATOR_UNDO_GROUP_MS;
  let lastBaseKey: string | null = null;
  let lastAt = 0;
  let epoch = 0;

  return (action: UnknownAction): string | null => {
    const baseKey = getGeneratorUndoGroupBaseKey(action);

    if (baseKey == null) {
      lastBaseKey = null;
      return null;
    }

    const t = now();
    if (baseKey !== lastBaseKey || t - lastAt >= windowMs) {
      epoch += 1;
    }

    lastBaseKey = baseKey;
    lastAt = t;
    return `${baseKey}#${epoch}`;
  };
};

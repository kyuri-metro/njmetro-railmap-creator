import { configureStore } from '@reduxjs/toolkit';
import undoable, { ActionCreators as UndoActionCreators, excludeAction } from 'redux-undo';
import generatorReducer, { setCurrentStation } from './features/generatorSlice';
import preferencesReducer from './features/preferencesSlice';
import { createGeneratorUndoGroupBy } from './features/generatorUndoConfig';

const undoableGeneratorReducer = undoable(generatorReducer, {
  limit: 50,
  filter: excludeAction(setCurrentStation.type),
  groupBy: createGeneratorUndoGroupBy(),
  syncFilter: true,
});

export const store = configureStore({
  reducer: {
    generator: undoableGeneratorReducer,
    preferences: preferencesReducer,
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware(),
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;

export { UndoActionCreators };

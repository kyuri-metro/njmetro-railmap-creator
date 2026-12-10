import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { readAppPreferences, type AppPreferences } from '../appPreferences';
import type { RootState } from '../store';

const initialState: AppPreferences = readAppPreferences();

const preferencesSlice = createSlice({
  name: 'preferences',
  initialState,
  reducers: {
    setAutoFillNjmetroLineColor(state, action: PayloadAction<boolean>) {
      state.autoFillNjmetroLineColor = action.payload;
    },
  },
});

export const { setAutoFillNjmetroLineColor } = preferencesSlice.actions;
export const selectAutoFillNjmetroLineColor = (state: RootState) =>
  state.preferences.autoFillNjmetroLineColor;
export default preferencesSlice.reducer;

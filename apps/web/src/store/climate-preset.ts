import { create } from "zustand";
import { DEFAULT_CLIMATE_PRESET, type ClimatePresetId } from "../features/climate/types";

/** Session-only climate period preset. Never persisted: a page load starts from the default. */
export const useClimatePresetStore = create<{
  preset: ClimatePresetId;
  setPreset: (preset: ClimatePresetId) => void;
}>((set) => ({
  preset: DEFAULT_CLIMATE_PRESET,
  setPreset: (preset) => set({ preset }),
}));

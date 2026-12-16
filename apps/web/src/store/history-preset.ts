import { create } from "zustand";
import { DEFAULT_PRESET, type PresetId } from "../features/history/types";

/** Session-only preset. Deliberately not persisted: a page load starts from the default. */
export const useHistoryPresetStore = create<{ preset: PresetId; setPreset: (p: PresetId) => void }>((set) => ({
  preset: DEFAULT_PRESET,
  setPreset: (preset) => set({ preset }),
}));

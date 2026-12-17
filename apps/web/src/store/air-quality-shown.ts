import { create } from "zustand";
import type { AirQualityDataset } from "../features/air-quality/types";

/**
 * Session-memory record of what Air Quality last displayed, so it survives in-app navigation
 * while a candidate city awaits Weather. Never persisted.
 */
export const useAirQualityShownStore = create<{
  /** Last displayed result that has readings. */
  data: AirQualityDataset | undefined;
  /** Last displayed result of any kind (including an empty one). */
  any: AirQualityDataset | undefined;
  record: (d: AirQualityDataset, hasReadings: boolean) => void;
}>((set) => ({
  data: undefined,
  any: undefined,
  record: (d, hasReadings) => set((s) => ({ any: d, data: hasReadings ? d : s.data })),
}));

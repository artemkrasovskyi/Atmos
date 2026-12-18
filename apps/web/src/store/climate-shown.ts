import { create } from "zustand";
import type { ClimateDataset } from "../features/climate/types";

/**
 * Session-memory record of what Climate Analytics last displayed, so it survives in-app navigation
 * and pending selections. Never persisted.
 */
export const useClimateShownStore = create<{
  /** Last eligible displayed result with displayable analysis values. */
  data: ClimateDataset | undefined;
  /** Last eligible displayed result of any kind (including an empty one). */
  any: ClimateDataset | undefined;
  record: (dataset: ClimateDataset, hasReadings: boolean) => void;
}>((set) => ({
  data: undefined,
  any: undefined,
  record: (dataset, hasReadings) =>
    set((state) => ({ any: dataset, data: hasReadings ? dataset : state.data })),
}));

import { create } from "zustand";
import type { HistoryDataset } from "../features/history/types";

/**
 * Session-memory record of what Historical Analytics last displayed, so it survives in-app
 * navigation while a candidate city awaits Weather. Never persisted.
 */
export const useHistoryShownStore = create<{
  /** Last displayed result that has readings. */
  data: HistoryDataset | undefined;
  /** Last displayed result of any kind (including an empty one). */
  any: HistoryDataset | undefined;
  record: (d: HistoryDataset, hasReadings: boolean) => void;
}>((set) => ({
  data: undefined,
  any: undefined,
  record: (d, hasReadings) => set((s) => ({ any: d, data: hasReadings ? d : s.data })),
}));

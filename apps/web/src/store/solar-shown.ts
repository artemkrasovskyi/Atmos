import { create } from "zustand";
import type { CivilDate, SolarDataset } from "../features/solar/types";

/** What the Solar workspace displayed: its dataset plus the selected civil date at display time. */
export interface SolarSnapshot {
  dataset: SolarDataset;
  selectedDate: CivilDate;
}

/**
 * Session-memory record of what Solar & Astronomy last displayed, so it survives in-app
 * navigation while a confirmed city/window replacement loads or fails. Never persisted.
 */
export const useSolarShownStore = create<{
  /** Last eligible displayed snapshot with usable content (not empty). */
  data: SolarSnapshot | undefined;
  /** Last eligible displayed snapshot of any kind (including empty). */
  any: SolarSnapshot | undefined;
  record: (snapshot: SolarSnapshot, hasReadings: boolean) => void;
}>((set) => ({
  data: undefined,
  any: undefined,
  record: (snapshot, hasReadings) =>
    set((state) => ({ any: snapshot, data: hasReadings ? snapshot : state.data })),
}));

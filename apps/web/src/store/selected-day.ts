import { create } from "zustand";

/** Transient (never persisted) selected forecast date, scoped to one location. */
interface SelectedDayState {
  locationId: number | undefined;
  date: string | undefined;
  select: (locationId: number, date: string) => void;
  reset: () => void;
}

export const useSelectedDayStore = create<SelectedDayState>((set) => ({
  locationId: undefined,
  date: undefined,
  select: (locationId, date) => set({ locationId, date }),
  reset: () => set({ locationId: undefined, date: undefined }),
}));

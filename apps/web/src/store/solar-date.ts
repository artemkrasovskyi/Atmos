import { create } from "zustand";
import type { CivilDate } from "../features/solar/types";

/** Session-only Solar date intent. Never persisted: a reload starts from city-local today. */
export const useSolarDateStore = create<{
  selectedDate: CivilDate | undefined;
  setSelectedDate: (date: CivilDate) => void;
  reset: () => void;
}>((set) => ({
  selectedDate: undefined,
  setSelectedDate: (selectedDate) => set({ selectedDate }),
  reset: () => set({ selectedDate: undefined }),
}));

import { create } from "zustand";
import { locationSchema, type Location } from "@atmos/contracts";

export const ACTIVE_LOCATION_STORAGE_KEY = "atmos.activeLocation";

/** Shown as the target when no valid last-successful city is saved. Not a confirmed active city. */
export const DEFAULT_LOCATION: Location = {
  id: 703448,
  city: "Kyiv",
  country: "Ukraine",
  countryCode: "UA",
  timeZone: "Europe/Kyiv",
};

/**
 * Reads the last weather-confirmed location (written only by a later weather stage).
 * Missing, corrupt or unavailable storage yields undefined.
 */
export function readActiveLocation(): Location | undefined {
  try {
    const raw = localStorage.getItem(ACTIVE_LOCATION_STORAGE_KEY);
    if (raw === null) return undefined;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null || (parsed as { v?: unknown }).v !== 1) {
      return undefined;
    }
    const result = locationSchema.safeParse((parsed as { location?: unknown }).location);
    return result.success ? result.data : undefined;
  } catch {
    return undefined;
  }
}

function writeActiveLocation(location: Location) {
  try {
    localStorage.setItem(ACTIVE_LOCATION_STORAGE_KEY, JSON.stringify({ v: 1, location }));
  } catch {
    // storage unavailable: the city is active for this session only
  }
}

interface LocationState {
  /** Last successfully weather-confirmed location, if any. Never set from a search choice. */
  activeLocation: Location | undefined;
  /** Transient choice awaiting the next stage's weather request. Never persisted. */
  pendingCandidate: Location | undefined;
  /** Bumped on every new candidate so an older completion can never commit. */
  generation: number;
  selectCandidate: (location: Location) => void;
  /**
   * Commits a weather-confirmed location and persists it. Rejected (returns false) when the
   * selection generation or target no longer matches.
   */
  confirmLocation: (location: Location, generation: number) => boolean;
}

export const useLocationStore = create<LocationState>((set, get) => ({
  activeLocation: readActiveLocation(),
  pendingCandidate: undefined,
  generation: 0,
  selectCandidate: (location) => {
    if (get().pendingCandidate?.id === location.id) return;
    set({ pendingCandidate: location, generation: get().generation + 1 });
  },
  confirmLocation: (location, generation) => {
    const { generation: current, pendingCandidate, activeLocation } = get();
    const parsed = locationSchema.safeParse(location);
    if (!parsed.success || generation !== current) return false;
    const expectedId = pendingCandidate ? pendingCandidate.id : activeLocation ? undefined : DEFAULT_LOCATION.id;
    if (expectedId !== parsed.data.id) return false;
    writeActiveLocation(parsed.data);
    set({ activeLocation: parsed.data, pendingCandidate: undefined });
    return true;
  },
}));

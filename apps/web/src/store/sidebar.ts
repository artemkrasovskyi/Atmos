import { create } from "zustand";

export const SIDEBAR_STORAGE_KEY = "atmos.sidebar";

/** Reads the saved collapse flag; any missing/invalid/unavailable value means expanded. */
export function readCollapsed(): boolean {
  try {
    const raw = localStorage.getItem(SIDEBAR_STORAGE_KEY);
    if (raw === null) return false;
    const parsed: unknown = JSON.parse(raw);
    if (
      typeof parsed === "object" &&
      parsed !== null &&
      (parsed as { v?: unknown }).v === 1 &&
      typeof (parsed as { collapsed?: unknown }).collapsed === "boolean"
    ) {
      return (parsed as { collapsed: boolean }).collapsed;
    }
  } catch {
    // storage unavailable or corrupt JSON: fall through to default
  }
  return false;
}

function writeCollapsed(collapsed: boolean) {
  try {
    localStorage.setItem(SIDEBAR_STORAGE_KEY, JSON.stringify({ v: 1, collapsed }));
  } catch {
    // storage unavailable: preference simply isn't remembered
  }
}

interface SidebarState {
  collapsed: boolean;
  toggle: () => void;
}

/** UI preference only; server data never belongs here. */
export const useSidebarStore = create<SidebarState>((set, get) => ({
  collapsed: readCollapsed(),
  toggle: () => {
    const collapsed = !get().collapsed;
    set({ collapsed });
    writeCollapsed(collapsed);
  },
}));

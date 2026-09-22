import { DEFAULT_SETTINGS } from "@/lib/types";
import type { PlannerState, StorageAdapter } from "./adapter";

const STORAGE_KEY = "astoria-route-planner";

export const localStorageAdapter: StorageAdapter = {
  async load() {
    if (typeof window === "undefined") return null;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const state = JSON.parse(raw) as PlannerState;
      return {
        ...state,
        settings: { ...DEFAULT_SETTINGS, ...state.settings },
      };
    } catch {
      return null;
    }
  },

  async save(state) {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  },
};

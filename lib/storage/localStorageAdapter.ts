import type { PlannerState, StorageAdapter } from "./adapter";
import { migratePlannerState } from "./migrate";

const STORAGE_KEY = "astoria-route-planner";

export const localStorageAdapter: StorageAdapter = {
  async load() {
    if (typeof window === "undefined") return null;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      return migratePlannerState(JSON.parse(raw) as PlannerState);
    } catch {
      return null;
    }
  },

  async save(state) {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  },
};

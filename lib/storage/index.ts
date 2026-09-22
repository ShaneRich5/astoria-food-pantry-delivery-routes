import { DEFAULT_SETTINGS } from "@/lib/types";
import type { PlannerState, StorageAdapter } from "./adapter";
import { localStorageAdapter } from "./localStorageAdapter";

export type { PlannerState, StorageAdapter } from "./adapter";

export function getStorageAdapter(): StorageAdapter {
  return localStorageAdapter;
}

export function getDefaultPlannerState(): PlannerState {
  return {
    deliveries: [],
    routes: [],
    unassigned: [],
    settings: { ...DEFAULT_SETTINGS },
  };
}

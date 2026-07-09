import type { Delivery, Route, Settings } from "./types";
import { DEFAULT_SETTINGS } from "./types";

const STORAGE_KEY = "astoria-route-planner";

export interface PlannerState {
  deliveries: Delivery[];
  routes: Route[];
  unassigned: Delivery[];
  settings: Settings;
}

export function loadPlannerState(): PlannerState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const state = JSON.parse(raw) as PlannerState;
    return {
      ...state,
      settings: { ...DEFAULT_SETTINGS, ...state.settings },
    };
  } catch {
    return null;
  }
}

export function savePlannerState(state: PlannerState): void {
  if (typeof window === "undefined") return;
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function getDefaultPlannerState(): PlannerState {
  return {
    deliveries: [],
    routes: [],
    unassigned: [],
    settings: { ...DEFAULT_SETTINGS },
  };
}

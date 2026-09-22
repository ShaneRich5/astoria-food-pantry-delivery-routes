import type { Delivery, Route, Settings } from "@/lib/types";

export interface PlannerState {
  deliveries: Delivery[];
  routes: Route[];
  unassigned: Delivery[];
  settings: Settings;
}

export interface StorageAdapter {
  load(): Promise<PlannerState | null>;
  save(state: PlannerState): Promise<void>;
}

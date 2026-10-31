import { useRef, useState } from "react";
import type { Delivery, Route } from "@/lib/types";

export interface PlanSnapshot {
  deliveries: Delivery[];
  routes: Route[];
  unassigned: Delivery[];
}

const HISTORY_LIMIT = 100;
/** Edits with the same key this close together undo as one, so typing a
 * name is one step rather than one per letter. */
const COALESCE_MS = 1000;

/**
 * Undo and redo for the plan. Call `record` just before applying an edit;
 * `undo` and `redo` return the snapshot to show, or null when there is
 * nothing to go back or forward to.
 */
export function usePlanHistory(current: PlanSnapshot) {
  const [past, setPast] = useState<PlanSnapshot[]>([]);
  const [future, setFuture] = useState<PlanSnapshot[]>([]);
  const lastEdit = useRef<{ key: string; at: number } | null>(null);

  function record(key?: string) {
    const now = Date.now();
    const previous = lastEdit.current;
    lastEdit.current = key ? { key, at: now } : null;
    if (key && previous?.key === key && now - previous.at < COALESCE_MS) {
      return;
    }
    setPast((p) => [...p.slice(-(HISTORY_LIMIT - 1)), current]);
    setFuture([]);
  }

  function undo(): PlanSnapshot | null {
    const previous = past.at(-1);
    if (!previous) return null;
    setPast(past.slice(0, -1));
    setFuture([...future, current]);
    lastEdit.current = null;
    return previous;
  }

  function redo(): PlanSnapshot | null {
    const next = future.at(-1);
    if (!next) return null;
    setFuture(future.slice(0, -1));
    setPast([...past, current]);
    lastEdit.current = null;
    return next;
  }

  function clear() {
    setPast([]);
    setFuture([]);
    lastEdit.current = null;
  }

  return {
    canUndo: past.length > 0,
    canRedo: future.length > 0,
    record,
    undo,
    redo,
    clear,
  };
}

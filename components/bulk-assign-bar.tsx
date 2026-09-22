"use client";

import { useState } from "react";
import { UNASSIGNED_ROUTE_ID } from "@/lib/routeEdits";
import type { Route, RouteType } from "@/lib/types";

export type BulkTarget =
  { kind: "existing"; routeId: string } | { kind: "new"; type: RouteType };

interface BulkAssignBarProps {
  count: number;
  routes: Route[];
  onMove: (target: BulkTarget) => void;
  onClear: () => void;
}

const NEW_WALK = "__new-walk";
const NEW_BIKE = "__new-bike";

export function BulkAssignBar({
  count,
  routes,
  onMove,
  onClear,
}: BulkAssignBarProps) {
  const [target, setTarget] = useState(NEW_WALK);

  function handleMove() {
    if (target === NEW_WALK) onMove({ kind: "new", type: "walk" });
    else if (target === NEW_BIKE) onMove({ kind: "new", type: "bike" });
    else onMove({ kind: "existing", routeId: target });
  }

  return (
    <div className="sticky top-0 z-10 flex flex-wrap items-center gap-2 rounded-lg border border-zinc-900 bg-zinc-900 px-3 py-2 text-sm text-white shadow-lg">
      <span className="font-medium">{count} selected</span>
      <span className="text-zinc-400">Move to</span>
      <select
        value={target}
        onChange={(e) => setTarget(e.target.value)}
        className="min-w-0 flex-1 rounded bg-white px-2 py-1 text-sm text-zinc-900"
      >
        <option value={NEW_WALK}>New walk group</option>
        <option value={NEW_BIKE}>New bike group</option>
        {routes.map((r) => (
          <option key={r.id} value={r.id}>
            {r.name} ({r.stops.length})
          </option>
        ))}
        <option value={UNASSIGNED_ROUTE_ID}>Unassigned</option>
      </select>
      <button
        type="button"
        onClick={handleMove}
        className="rounded bg-white px-3 py-1 font-medium text-zinc-900 hover:bg-zinc-200"
      >
        Move
      </button>
      <button
        type="button"
        onClick={onClear}
        className="text-zinc-300 hover:text-white"
      >
        Clear
      </button>
    </div>
  );
}

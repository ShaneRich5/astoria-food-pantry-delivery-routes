"use client";

import { useState } from "react";
import { plural } from "@/lib/planTotals";
import { UNASSIGNED_ROUTE_ID } from "@/lib/routeEdits";
import type { Route } from "@/lib/types";

/** Where picked deliveries go: a group (or "unassigned", the
 * UNASSIGNED_ROUTE_ID), or a new group named in the Create group dialog. */
export type BulkTarget =
  { kind: "existing"; routeId: string } | { kind: "new" };

const NEW_GROUP = "__new-group";

/** Reads a value from <RouteTargetOptions>. */
export function routeTargetFromValue(value: string): BulkTarget {
  if (value === NEW_GROUP) return { kind: "new" };
  return { kind: "existing", routeId: value };
}

/** Everywhere a delivery can be moved to: a new group, a group, or out of
 * every group. Group options' values are group ids. */
export function RouteTargetOptions({ routes }: { routes: Route[] }) {
  return (
    <>
      <option value={NEW_GROUP}>New group…</option>
      {routes.map((r) => (
        <option key={r.id} value={r.id}>
          {r.name} ({r.stops.length})
        </option>
      ))}
      <option value={UNASSIGNED_ROUTE_ID}>Not in a group</option>
    </>
  );
}

interface BulkAssignBarProps {
  count: number;
  bags: number;
  routes: Route[];
  onMove: (target: BulkTarget) => void;
  onClear: () => void;
}

/** What to do with the deliveries picked on the map or in the lists. */
export function BulkAssignBar({
  count,
  bags,
  routes,
  onMove,
  onClear,
}: BulkAssignBarProps) {
  const [target, setTarget] = useState(routes[0]?.id ?? UNASSIGNED_ROUTE_ID);
  // A group deleted since it was picked falls back to the first one.
  const value =
    target === UNASSIGNED_ROUTE_ID || routes.some((r) => r.id === target)
      ? target
      : (routes[0]?.id ?? UNASSIGNED_ROUTE_ID);

  return (
    <section
      aria-label="Picked deliveries"
      className="pointer-events-auto flex flex-wrap items-center gap-2 rounded-lg bg-zinc-900 px-3 py-2 text-sm text-white shadow-lg"
    >
      <span className="font-medium">
        {plural(count, "delivery", "deliveries")} picked · {plural(bags, "bag")}
      </span>
      <button
        type="button"
        onClick={() => onMove({ kind: "new" })}
        className="rounded bg-white px-3 py-1 font-medium text-zinc-900 hover:bg-zinc-200"
      >
        Create group
      </button>
      <span className="flex min-w-0 items-center gap-1">
        <select
          value={value}
          onChange={(e) => setTarget(e.target.value)}
          aria-label="Group to move them to"
          className="min-w-0 max-w-40 rounded bg-white px-2 py-1 text-sm text-zinc-900"
        >
          {routes.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name} ({r.stops.length})
            </option>
          ))}
          <option value={UNASSIGNED_ROUTE_ID}>Not in a group</option>
        </select>
        <button
          type="button"
          onClick={() => onMove({ kind: "existing", routeId: value })}
          className="rounded border border-white/40 px-3 py-1 font-medium hover:bg-white/10"
        >
          Move
        </button>
      </span>
      <button
        type="button"
        onClick={onClear}
        className="ml-auto text-zinc-300 hover:text-white"
      >
        Clear
      </button>
    </section>
  );
}

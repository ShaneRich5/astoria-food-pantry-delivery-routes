"use client";

import { Icon } from "./pantry-icons";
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
  /** Deletes the picked deliveries. Shown only with Show bulk delete on. */
  onDelete?: () => void;
}

/** What to do with the deliveries picked on the map or in the lists. */
export function BulkAssignBar({
  count,
  bags,
  routes,
  onMove,
  onClear,
  onDelete,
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
      className="picked-actions"
      data-picked={count > 0}
    >
      <span
        className="inline-flex items-center gap-2 font-semibold"
        aria-live="polite"
      >
        <Icon name="group" size={18} />
        {plural(count, "delivery", "deliveries")} picked · {plural(bags, "bag")}
      </span>
      <button
        type="button"
        onClick={() => onMove({ kind: "new" })}
        disabled={count === 0}
        className="plan-button primary new-group"
      >
        <Icon name="plus" size={16} />
        New group
      </button>
      {count > 0 && (
        <>
          {" "}
          <span className="flex min-w-0 items-center gap-1.5">
            <select
              value={value}
              onChange={(e) => setTarget(e.target.value)}
              aria-label="Group to move them to"
              className="min-h-10 min-w-0 max-w-36 rounded-lg border border-zinc-300 bg-white px-2 text-[13px]"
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
              className="plan-button"
            >
              Move
            </button>
          </span>
          {onDelete && (
            <button
              type="button"
              onClick={onDelete}
              className="plan-button danger"
            >
              <Icon name="trash" size={16} />
              Delete
            </button>
          )}
          <button
            type="button"
            onClick={onClear}

            className="plan-button quiet ml-auto"
          >
            Clear
          </button>
        </>
      )}
    </section>
  );
}

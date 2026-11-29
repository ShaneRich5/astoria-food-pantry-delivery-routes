"use client";

import { planCounts, plural } from "@/lib/planTotals";
import type { Delivery, Route } from "@/lib/types";

interface PlanSummaryProps {
  routes: Route[];
  unassigned: Delivery[];
}

/** How many deliveries there are, and how many still need a group. */
export function PlanSummary({ routes, unassigned }: PlanSummaryProps) {
  const counts = planCounts(routes, unassigned);
  return (
    <dl
      aria-label="Delivery totals"
      className="grid grid-cols-3 gap-2 text-center"
    >
      <div className="rounded-lg border border-zinc-200 bg-white px-2 py-2">
        <dt className="text-xs text-zinc-500">Deliveries</dt>
        <dd className="text-lg font-semibold" data-testid="total-count">
          {counts.total}
        </dd>
      </div>
      <div className="rounded-lg border border-zinc-200 bg-white px-2 py-2">
        <dt className="text-xs text-zinc-500">In a group</dt>
        <dd className="text-lg font-semibold" data-testid="assigned-count">
          {counts.inGroups}
        </dd>
      </div>
      <div
        className={`rounded-lg border px-2 py-2 ${
          counts.notInGroup > 0
            ? "border-amber-300 bg-amber-50"
            : "border-zinc-200 bg-white"
        }`}
      >
        <dt className="text-xs text-zinc-500">Not in a group</dt>
        <dd className="text-lg font-semibold" data-testid="unassigned-count">
          {counts.notInGroup}
        </dd>
      </div>
      <p className="sr-only" aria-live="polite">
        {plural(counts.inGroups, "delivery", "deliveries")} in{" "}
        {plural(counts.groups, "group")}, {counts.notInGroup} not in a group.
      </p>
    </dl>
  );
}

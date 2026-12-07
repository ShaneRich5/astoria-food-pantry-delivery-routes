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
      className="grid grid-cols-3 gap-2 text-left"
    >
      <div className="flex flex-col rounded-lg border border-zinc-200 bg-white px-3 py-2">
        <dt className="text-xs text-zinc-500">Deliveries</dt>
        <dd
          className="order-first text-2xl font-semibold"
          data-testid="total-count"
        >
          {counts.total}
        </dd>
      </div>
      <div className="flex flex-col rounded-lg border border-zinc-200 bg-white px-3 py-2">
        <dt className="text-xs text-zinc-500">In a group</dt>
        <dd
          className="order-first text-2xl font-semibold"
          data-testid="assigned-count"
        >
          {counts.inGroups}
        </dd>
      </div>
      <div className="flex flex-col rounded-lg border border-zinc-200 bg-white px-3 py-2">
        <dt className="text-xs text-zinc-500">Not in a group</dt>
        <dd
          className="order-first text-2xl font-semibold"
          data-testid="unassigned-count"
        >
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

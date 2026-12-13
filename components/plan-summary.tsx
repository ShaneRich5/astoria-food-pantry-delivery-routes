"use client";

import { planCounts, plural } from "@/lib/planTotals";
import type { Delivery, Route } from "@/lib/types";
import { Icon } from "./pantry-icons";

interface PlanSummaryProps {
  routes: Route[];
  unassigned: Delivery[];
}

export function PlanSummary({ routes, unassigned }: PlanSummaryProps) {
  const counts = planCounts(routes, unassigned);
  const totals = [
    [
      "total-count",
      "Deliveries",
      counts.total,
      "bag",
      "bg-[#e6efff] text-[#1e57ac]",
    ],
    [
      "assigned-count",
      "In a group",
      counts.inGroups,
      "circleCheck",
      "bg-[#e2f5ed] text-[#006d5c]",
    ],
    [
      "unassigned-count",
      "Not in a group",
      counts.notInGroup,
      "pin",
      "bg-[#fff0df] text-[#ab4208]",
    ],
  ] as const;
  return (
    <>
      <dl
        data-tour="delivery-totals"
        aria-label="Delivery totals"
        className="plan-totals"
      >
        {totals.map(([testId, label, value, icon, color]) => (
          <div key={testId}>
            <dt>
              <span className={color}>
                <Icon name={icon} />
              </span>
              {label}
            </dt>
            <dd data-testid={testId}>{value}</dd>
          </div>
        ))}
      </dl>
      <p className="sr-only" aria-live="polite">
        {plural(counts.inGroups, "delivery", "deliveries")} in{" "}
        {plural(counts.groups, "group")}, {counts.notInGroup} not in a group.
      </p>
    </>
  );
}

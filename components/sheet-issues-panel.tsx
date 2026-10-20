"use client";

import type { SheetIssue } from "@/lib/sheets/types";

interface SheetIssuesPanelProps {
  issues: SheetIssue[];
  onDismiss: () => void;
}

export function SheetIssuesPanel({ issues, onDismiss }: SheetIssuesPanelProps) {
  const skipped = issues.filter((i) => i.severity === "error").length;
  const toCheck = issues.length - skipped;
  const summary = [
    skipped > 0 && `${skipped} row${skipped === 1 ? "" : "s"} skipped`,
    toCheck > 0 && `${toCheck} to double-check`,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <section className="rounded-lg border border-red-200 bg-red-50 p-4">
      <div className="mb-2 flex items-start justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wide text-red-700">
            Sheet needs attention
          </h2>
          <p className="text-xs text-red-700">{summary}</p>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          className="text-xs text-red-700 hover:text-red-900"
        >
          Dismiss
        </button>
      </div>
      <ul className="max-h-48 space-y-1.5 overflow-y-auto text-xs">
        {issues.map((issue) => (
          <li key={`${issue.row}-${issue.message}`} className="flex gap-2">
            <span
              className={`shrink-0 rounded px-1.5 py-0.5 font-medium tabular-nums ${
                issue.severity === "error"
                  ? "bg-red-100 text-red-800"
                  : "bg-amber-100 text-amber-800"
              }`}
            >
              Row {issue.row}
            </span>
            <span className="text-zinc-700">{issue.message}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

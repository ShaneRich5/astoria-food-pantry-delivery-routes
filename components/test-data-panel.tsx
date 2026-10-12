"use client";

import { useState } from "react";

interface TestDataPanelProps {
  onGenerate: (count: number, mode: "add" | "replace") => void;
}

const DEFAULT_COUNT = 20;
const MAX_COUNT = 200;

export function TestDataPanel({ onGenerate }: TestDataPanelProps) {
  const [count, setCount] = useState(DEFAULT_COUNT);

  const clampedCount = Math.min(MAX_COUNT, Math.max(1, count || 0));

  function handleAdd() {
    onGenerate(clampedCount, "add");
  }

  function handleReplace() {
    const confirmed = window.confirm(
      `Replace all current deliveries with ${clampedCount} randomly generated ones? Existing routes will be cleared.`,
    );
    if (!confirmed) return;
    onGenerate(clampedCount, "replace");
  }

  return (
    <details className="rounded-lg border border-zinc-200 bg-white p-4">
      <summary className="cursor-pointer text-sm font-semibold uppercase tracking-wide text-zinc-500">
        Test data
      </summary>
      <div className="mt-3 space-y-3">
        <p className="text-xs text-zinc-500">
          Scatter randomly generated deliveries around the pantry to test
          grouping and routing at scale.
        </p>
        <label className="block text-sm">
          <span className="mb-1 block text-zinc-700">Count</span>
          <input
            type="number"
            min={1}
            max={MAX_COUNT}
            value={count}
            onChange={(e) => setCount(parseInt(e.target.value, 10))}
            className="w-full rounded border border-zinc-300 px-3 py-2 text-sm"
          />
        </label>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={handleAdd}
            className="flex-1 rounded border border-zinc-300 px-3 py-2 text-sm font-medium hover:bg-zinc-50"
          >
            Add random deliveries
          </button>
          <button
            type="button"
            onClick={handleReplace}
            className="flex-1 rounded border border-red-200 px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
          >
            Replace all
          </button>
        </div>
      </div>
    </details>
  );
}

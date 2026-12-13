"use client";

import { display } from "@/app/fonts";
import { useEffect, useRef, useState } from "react";
import { routeTypeFromName } from "@/lib/sheets/routesFromSheet";
import type { SaveMode } from "@/lib/sheets/saveRoutesToSheet";
import type { SheetSnapshot } from "@/lib/sheets/types";
import type { Delivery, Route } from "@/lib/types";

interface SaveToSheetDialogProps {
  sheet: SheetSnapshot;
  routes: Route[];
  deliveries: Delivery[];
  onCancel: () => void;
  onSave: (mode: SaveMode, tabTitle: string) => void;
}

function defaultTabTitle(): string {
  const date = new Date().toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
  return `Routes ${date}`;
}

function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

export function SaveToSheetDialog({
  sheet,
  routes,
  deliveries,
  onCancel,
  onSave,
}: SaveToSheetDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [mode, setMode] = useState<SaveMode>("new-tab");
  const [tabTitle, setTabTitle] = useState(defaultTabTitle);

  useEffect(() => {
    dialogRef.current?.showModal();
  }, []);

  const filled = routes.filter((r) => r.stops.length > 0);
  const routed = new Set(
    filled.flatMap((r) => r.stops.map((s) => s.delivery.id)),
  );
  const notRouted = deliveries.filter((d) => !routed.has(d.id));
  const keepRoute = notRouted.filter(
    (d) => d.pantryRoute && !routeTypeFromName(d.pantryRoute),
  ).length;
  const noRoute = notRouted.length - keepRoute;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    onSave(mode, tabTitle);
  }

  return (
    <dialog
      ref={dialogRef}
      onClose={onCancel}
      className="m-auto w-full max-w-md rounded-2xl p-0 text-[#113d35] backdrop:bg-[#0f312e]/40"
    >
      <form onSubmit={handleSubmit} className="space-y-4 p-5">
        <h2 className={`${display.className} text-2xl`}>
          Save routes to Google Sheets
        </h2>

        <ul className="list-disc space-y-1 pl-5 text-sm text-zinc-700">
          <li>
            {plural(filled.length, "route")} with {plural(routed.size, "stop")}
          </li>
          {keepRoute > 0 && (
            <li>
              {plural(keepRoute, "household")} on routes the planner
              doesn&apos;t plan (like drivers) keep their sheet route
            </li>
          )}
          {noRoute > 0 && (
            <li>{plural(noRoute, "household")} saved with no route</li>
          )}
          {sheet.keptRows.length > 0 && (
            <li>
              {plural(sheet.keptRows.length, "row")} the planner didn&apos;t
              load (backup routes, inactive, problems) copied as they are
            </li>
          )}
        </ul>

        <fieldset className="space-y-3">
          <label className="flex gap-2 text-sm">
            <input
              type="radio"
              name="mode"
              checked={mode === "new-tab"}
              onChange={() => setMode("new-tab")}
              className="mt-1"
            />
            <span>
              <span className="font-medium">Save to a new tab</span>{" "}
              <span className="text-zinc-500">(recommended)</span>
              <span className="block text-xs text-zinc-500">
                “{sheet.tabTitle}” stays as it is. The planner switches to the
                new tab, so saving again can update it.
              </span>
            </span>
          </label>
          {mode === "new-tab" && (
            <input
              type="text"
              value={tabTitle}
              onChange={(e) => setTabTitle(e.target.value)}
              aria-label="New tab name"
              className="ml-6 w-[calc(100%-1.5rem)] rounded border border-zinc-300 px-3 py-2 text-sm"
            />
          )}
          <label className="flex gap-2 text-sm">
            <input
              type="radio"
              name="mode"
              checked={mode === "overwrite"}
              onChange={() => setMode("overwrite")}
              className="mt-1"
            />
            <span>
              <span className="font-medium">Overwrite “{sheet.tabTitle}”</span>
              <span className="block text-xs text-zinc-500">
                Replaces the tab&apos;s rows with this plan. It stops if someone
                edited the tab since you loaded it. Cell colors and comments
                stay where they are rather than moving with their rows; File →
                Version history can bring the old rows back.
              </span>
            </span>
          </label>
        </fieldset>

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            className="plan-button"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={mode === "new-tab" && tabTitle.trim() === ""}
            className={`min-h-10 rounded-lg px-4 py-2 text-sm font-medium text-white disabled:opacity-50 ${
              mode === "overwrite"
                ? "bg-red-600 hover:bg-red-700"
                : "bg-[#006d5c] hover:bg-[#004e43]"
            }`}
          >
            {mode === "overwrite" ? "Overwrite tab" : "Save to new tab"}
          </button>
        </div>
      </form>
    </dialog>
  );
}

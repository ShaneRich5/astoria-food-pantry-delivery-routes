"use client";

import { useState } from "react";
import {
  clampRadiusMiles,
  FIRST_RADIUS_MILES,
  MAX_RADIUS_MILES,
  MIN_RADIUS_MILES,
  RADIUS_GUIDES,
  RADIUS_STEP_MILES,
  shownGuides,
  type RadiusGuide,
} from "@/lib/radiusGuides";
import type { Settings } from "@/lib/types";

interface RadiusGuidesControlProps {
  settings: Settings;
  onChange: (settings: Settings) => void;
}

function LineSample({ guide }: { guide: RadiusGuide }) {
  return (
    <svg width="20" height="4" aria-hidden="true" className="shrink-0">
      <line
        x1="0"
        y1="2"
        x2="20"
        y2="2"
        stroke={guide.color}
        strokeWidth="2"
        strokeDasharray={guide.dashArray}
      />
    </svg>
  );
}

function RecommendedDistance({
  guide,
  miles,
  onUse,
}: {
  guide: RadiusGuide;
  miles: number | undefined;
  onUse: (miles: number) => void;
}) {
  const recommended = guide.recommendedMiles;
  if (recommended === undefined) {
    return miles === undefined ? (
      <p className="pl-6 text-zinc-500">
        No suggested distance. Enter one to draw this ring.
      </p>
    ) : null;
  }
  return (
    <p className="flex items-center gap-2 pl-6 text-zinc-500">
      Recommended: {recommended} mi
      {miles !== recommended && (
        <button
          type="button"
          onClick={() => onUse(recommended)}
          aria-label={`Use the recommended ${guide.label.toLowerCase()} distance`}
          className="rounded border border-zinc-300 px-1.5 font-medium text-zinc-700 hover:bg-zinc-50"
        >
          Use
        </button>
      )}
    </p>
  );
}

/**
 * The map's distance rings: walking, bicycle and driving circles around the
 * pantry, each shown, hidden and sized on its own. Folded down to a key of
 * the rings on show until someone opens it.
 */
export function RadiusGuidesControl({
  settings,
  onChange,
}: RadiusGuidesControlProps) {
  const [open, setOpen] = useState(false);
  const shown = shownGuides(settings);

  /** A ring that had no distance yet comes on as soon as it gets one. */
  function setMiles(guide: RadiusGuide, miles: number) {
    const first = settings[guide.milesKey] === undefined;
    onChange({
      ...settings,
      [guide.milesKey]: clampRadiusMiles(miles),
      ...(first ? { [guide.showKey]: true } : {}),
    });
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-expanded={false}
        className="space-y-1 rounded bg-white/95 px-2 py-1.5 text-left text-xs text-zinc-700 shadow hover:bg-white"
      >
        <span className="block font-medium">Distance rings</span>
        {shown.length === 0 ? (
          <span className="block text-zinc-500">Off</span>
        ) : (
          shown.map((guide) => (
            <span key={guide.id} className="flex items-center gap-2">
              <LineSample guide={guide} />
              {guide.label} · {guide.miles} mi
            </span>
          ))
        )}
      </button>
    );
  }

  return (
    <section
      aria-label="Distance rings"
      className="w-64 rounded bg-white px-3 py-2 text-xs text-zinc-700 shadow-lg"
    >
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold">Distance rings</h2>
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-expanded
          className="rounded bg-teal-700 px-2 py-1 font-medium text-white"
        >
          Done
        </button>
      </div>
      <p className="mt-1 text-zinc-500">
        Circles around the pantry, measured in a straight line. They&apos;re
        only a guide: they don&apos;t change any group.
      </p>
      <ul className="mt-2 space-y-2">
        {RADIUS_GUIDES.map((guide) => {
          const miles = settings[guide.milesKey];
          const shownNow = settings[guide.showKey];
          return (
            <li key={guide.id} className="space-y-1">
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={shownNow && miles !== undefined}
                  disabled={miles === undefined}
                  title={
                    miles === undefined ? "Enter a distance first" : undefined
                  }
                  onChange={(e) =>
                    onChange({ ...settings, [guide.showKey]: e.target.checked })
                  }
                  className="h-4 w-4"
                />
                <LineSample guide={guide} />
                <span className="font-medium">
                  Show {guide.label.toLowerCase()} ring
                </span>
              </label>
              <div className="flex items-center gap-1 pl-6">
                <button
                  type="button"
                  onClick={() =>
                    miles !== undefined &&
                    setMiles(guide, miles - RADIUS_STEP_MILES)
                  }
                  disabled={miles === undefined || miles <= MIN_RADIUS_MILES}
                  aria-label={`Smaller ${guide.label.toLowerCase()} ring`}
                  className="h-7 w-7 rounded border border-zinc-300 font-semibold hover:bg-zinc-50 disabled:opacity-40"
                >
                  −
                </button>
                <input
                  type="number"
                  min={MIN_RADIUS_MILES}
                  max={MAX_RADIUS_MILES}
                  step={RADIUS_STEP_MILES}
                  value={miles ?? ""}
                  placeholder="–"
                  onChange={(e) => {
                    const value = parseFloat(e.target.value);
                    if (Number.isFinite(value)) setMiles(guide, value);
                  }}
                  aria-label={`${guide.label} distance in miles`}
                  className="h-7 w-16 rounded border border-zinc-300 px-1 text-center"
                />
                <button
                  type="button"
                  onClick={() =>
                    setMiles(
                      guide,
                      miles === undefined
                        ? FIRST_RADIUS_MILES
                        : miles + RADIUS_STEP_MILES,
                    )
                  }
                  disabled={miles !== undefined && miles >= MAX_RADIUS_MILES}
                  aria-label={`Bigger ${guide.label.toLowerCase()} ring`}
                  className="h-7 w-7 rounded border border-zinc-300 font-semibold hover:bg-zinc-50 disabled:opacity-40"
                >
                  +
                </button>
                <span className="text-zinc-500">miles</span>
              </div>
              <RecommendedDistance
                guide={guide}
                miles={miles}
                onUse={(value) => setMiles(guide, value)}
              />
            </li>
          );
        })}
      </ul>
    </section>
  );
}

"use client";

import { useState } from "react";
import {
  clampRadiusMiles,
  FIRST_RADIUS_MILES,
  MAX_RADIUS_MILES,
  MIN_RADIUS_MILES,
  RADIUS_GUIDES,
  RADIUS_STEP_MILES,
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
 * pantry, each shown, hidden and sized on its own. Folded down, it's a key
 * whose rows switch each ring on and off in one tap; Adjust opens the
 * sizes.
 */
export function RadiusGuidesControl({
  settings,
  onChange,
}: RadiusGuidesControlProps) {
  const [open, setOpen] = useState(false);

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
    // Rings with a distance can be switched on and off right here, one tap
    // each; Adjust opens the sizes.
    const sized = RADIUS_GUIDES.flatMap((guide) => {
      const miles = settings[guide.milesKey];
      return miles === undefined ? [] : [{ ...guide, miles }];
    });
    return (
      <div
        role="group"
        aria-label="Distance rings key"
        className="min-w-44 rounded bg-white/95 pb-1 text-xs text-zinc-700 shadow"
      >
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-expanded={false}
          title="Change ring sizes, or add a driving ring"
          className="flex w-full items-center justify-between gap-3 rounded-t px-2 pb-1 pt-1.5 text-left hover:bg-zinc-50"
        >
          <span className="font-medium">Distance rings</span>
          <span className="text-zinc-500 underline">Adjust</span>
        </button>
        {sized.length === 0 && (
          <span className="block px-2 pb-0.5 text-zinc-500">Off</span>
        )}
        {sized.map((guide) => {
          const on = settings[guide.showKey];
          return (
            <button
              key={guide.id}
              type="button"
              aria-pressed={on}
              onClick={() => onChange({ ...settings, [guide.showKey]: !on })}
              title={on ? "Tap to hide this ring" : "Tap to show this ring"}
              className={`flex w-full items-center gap-2 px-2 py-1 text-left hover:bg-zinc-100 ${
                on ? "" : "text-zinc-400"
              }`}
            >
              <span
                aria-hidden
                className={`flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-sm border text-[10px] leading-none ${
                  on
                    ? "border-zinc-800 bg-zinc-800 text-white"
                    : "border-zinc-300 bg-white"
                }`}
              >
                {on ? "✓" : ""}
              </span>
              <LineSample guide={guide} />
              {guide.label} · {guide.miles} mi
            </button>
          );
        })}
      </div>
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
          className="rounded bg-zinc-900 px-2 py-1 font-medium text-white"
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

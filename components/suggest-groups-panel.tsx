"use client";

import { GROUPING_METHODS } from "@/lib/grouping";
import type { Settings } from "@/lib/types";

interface SuggestGroupsPanelProps {
  settings: Settings;
  onChange: (settings: Settings) => void;
  onSuggest: () => void;
  disabled: boolean;
  busy: boolean;
  hasGroups: boolean;
}

/**
 * The planner's automatic grouping, kept as an optional extra: nothing runs
 * it but this button, and the default method needs no setting up.
 */
export function SuggestGroupsPanel({
  settings,
  onChange,
  onSuggest,
  disabled,
  busy,
  hasGroups,
}: SuggestGroupsPanelProps) {
  return (
    <section className="space-y-3 rounded-lg border border-zinc-200 bg-white p-4">
      <h2 className="text-sm font-semibold text-zinc-700">
        Suggest groups for me
      </h2>
      <p className="text-xs text-zinc-500">
        Optional. Puts nearby deliveries that aren&apos;t in a group yet into
        new groups, which you can then change by hand. It only runs when you
        press the button, and it never changes a group you already have. It
        walks deliveries inside the walking ring ({settings.walkRadiusMiles} mi)
        and bikes the rest; deliveries outside the bicycle ring
        {` (${settings.bikeRadiusMiles} mi)`} stay out of groups. Suggestions
        aim for small nearby groups. These are starting points; you can add as
        many deliveries as you need by hand.
        {hasGroups && " Your existing groups stay exactly as they are."}
      </p>
      <details>
        <summary className="cursor-pointer text-xs font-medium text-zinc-600">
          How it groups (optional)
        </summary>
        <div className="mt-2 space-y-1.5">
          {GROUPING_METHODS.map((method) => {
            const checked = settings.groupingMethod === method.id;
            return (
              <label
                key={method.id}
                className={`block cursor-pointer rounded border px-3 py-2 text-sm ${
                  checked
                    ? "border-zinc-900 bg-zinc-50"
                    : "border-zinc-200 hover:bg-zinc-50"
                }`}
              >
                <span className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="grouping-method"
                    value={method.id}
                    checked={checked}
                    onChange={() =>
                      onChange({ ...settings, groupingMethod: method.id })
                    }
                  />
                  <span className="font-medium text-zinc-800">
                    {method.label}
                  </span>
                </span>
                <span className="mt-1 block text-xs text-zinc-500">
                  {method.description}
                </span>
              </label>
            );
          })}
        </div>
      </details>
      <button
        type="button"
        onClick={onSuggest}
        disabled={disabled}
        className="w-full rounded border border-zinc-300 px-4 py-2 text-sm font-medium hover:bg-zinc-50 disabled:opacity-50"
      >
        {busy ? "Suggesting…" : "Suggest groups"}
      </button>
    </section>
  );
}

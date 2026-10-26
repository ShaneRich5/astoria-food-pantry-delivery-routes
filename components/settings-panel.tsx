"use client";

import { GROUPING_METHODS } from "@/lib/grouping";
import type { Settings } from "@/lib/types";

interface SettingsPanelProps {
  settings: Settings;
  onChange: (settings: Settings) => void;
}

export function SettingsPanel({ settings, onChange }: SettingsPanelProps) {
  return (
    <section className="rounded-lg border border-zinc-200 bg-white p-4">
      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-zinc-500">
        Settings
      </h2>
      <div className="space-y-3">
        <label className="block text-sm">
          <span className="mb-1 block text-zinc-700">Walk radius (miles)</span>
          <input
            type="number"
            min={0.1}
            max={5}
            step={0.1}
            value={settings.walkRadiusMiles}
            onChange={(e) =>
              onChange({
                ...settings,
                walkRadiusMiles: parseFloat(e.target.value) || 0,
              })
            }
            className="w-full rounded border border-zinc-300 px-3 py-2 text-sm"
          />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block text-zinc-700">Bike radius (miles)</span>
          <input
            type="number"
            min={0.5}
            max={10}
            step={0.1}
            value={settings.bikeRadiusMiles}
            onChange={(e) =>
              onChange({
                ...settings,
                bikeRadiusMiles: parseFloat(e.target.value) || 0,
              })
            }
            className="w-full rounded border border-zinc-300 px-3 py-2 text-sm"
          />
          <span className="mt-1 block text-xs text-zinc-500">
            Deliveries beyond this distance are left unassigned.
          </span>
        </label>
        <fieldset>
          <legend className="mb-1 text-sm text-zinc-700">
            How to group walking routes
          </legend>
          <div className="space-y-1.5">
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
          <span className="mt-1 block text-xs text-zinc-500">
            Applies the next time you generate or recompute routes. Every method
            keeps same-address deliveries together and walking routes under 0.45
            mi across; bike routes always pair nearby stops.
          </span>
        </fieldset>
        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={settings.showWalkRadius}
            onChange={(e) =>
              onChange({ ...settings, showWalkRadius: e.target.checked })
            }
            className="rounded border-zinc-300"
          />
          <span className="text-zinc-700">Show walk radius on map</span>
        </label>
        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={settings.showBikeRadius}
            onChange={(e) =>
              onChange({ ...settings, showBikeRadius: e.target.checked })
            }
            className="rounded border-zinc-300"
          />
          <span className="text-zinc-700">Show bike radius on map</span>
        </label>
        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={settings.showSelectedRouteOnly}
            onChange={(e) =>
              onChange({ ...settings, showSelectedRouteOnly: e.target.checked })
            }
            className="rounded border-zinc-300"
          />
          <span className="text-zinc-700">Show only the selected route</span>
        </label>
        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={settings.dragDeliveriesOnMap}
            onChange={(e) =>
              onChange({ ...settings, dragDeliveriesOnMap: e.target.checked })
            }
            className="rounded border-zinc-300"
          />
          <span className="text-zinc-700">Drag deliveries on map</span>
        </label>
        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={settings.clickMapToAddDelivery}
            onChange={(e) =>
              onChange({
                ...settings,
                clickMapToAddDelivery: e.target.checked,
              })
            }
            className="rounded border-zinc-300"
          />
          <span className="text-zinc-700">Click map to add delivery</span>
        </label>
      </div>
    </section>
  );
}

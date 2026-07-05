"use client";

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
      </div>
    </section>
  );
}

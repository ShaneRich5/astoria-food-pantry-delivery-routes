"use client";

import type { Settings } from "@/lib/types";

interface SettingsPanelProps {
  settings: Settings;
  onChange: (settings: Settings) => void;
}

export function SettingsPanel({ settings, onChange }: SettingsPanelProps) {
  return (
    <section className="rounded-lg border border-zinc-200 bg-white p-4">
      <h2 className="mb-3 text-sm font-semibold text-zinc-700">Map settings</h2>
      <p className="mb-3 text-xs text-zinc-500">
        Distance rings are set on the map itself, under Distance rings.
      </p>
      <div className="space-y-3">
        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={settings.showSelectedRouteOnly}
            onChange={(e) =>
              onChange({ ...settings, showSelectedRouteOnly: e.target.checked })
            }
            className="rounded border-zinc-300"
          />
          <span className="text-zinc-700">Show only the open group</span>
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
        <label className="flex cursor-pointer items-start gap-2 text-sm">
          <input
            type="checkbox"
            checked={settings.showBulkDelete}
            onChange={(e) =>
              onChange({ ...settings, showBulkDelete: e.target.checked })
            }
            className="mt-0.5 rounded border-zinc-300"
          />
          <span>
            <span className="block text-zinc-700">Show bulk delete</span>
            <span className="block text-xs text-zinc-500">
              Delete many groups or deliveries at once, for a demo reset or a
              new season. Undo works until the page is reloaded.
            </span>
          </span>
        </label>
      </div>
    </section>
  );
}

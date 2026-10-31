"use client";

import type { ContactMethod, Delivery, Route } from "@/lib/types";

interface DeliveryTableProps {
  deliveries: Delivery[];
  routes: Route[];
  unassigned: Delivery[];
  onUpdate: (delivery: Delivery) => void;
  onAdd: () => void;
  onRemove: (deliveryId: string) => void;
  /** Moves the delivery's pin to wherever its address is. */
  onLookUpAddress: (delivery: Delivery) => void;
}

function findRouteName(
  deliveryId: string,
  routes: Route[],
  unassigned: Delivery[],
): string {
  for (const route of routes) {
    if (route.stops.some((s) => s.delivery.id === deliveryId)) {
      return route.name;
    }
  }
  if (unassigned.some((d) => d.id === deliveryId)) {
    return "Unassigned";
  }
  return "—";
}

function DeliveryRow({
  delivery,
  routeName,
  onUpdate,
  onRemove,
  onLookUpAddress,
}: {
  delivery: Delivery;
  routeName: string;
  onUpdate: (delivery: Delivery) => void;
  onRemove: () => void;
  onLookUpAddress: () => void;
}) {
  function updateField<K extends keyof Delivery>(field: K, value: Delivery[K]) {
    onUpdate({ ...delivery, [field]: value });
  }

  return (
    <tr className="border-t border-zinc-100 align-top">
      <td className="px-3 py-2">
        <input
          type="text"
          value={delivery.recipientName}
          onChange={(e) => updateField("recipientName", e.target.value)}
          placeholder="Recipient name"
          className="w-full min-w-[7rem] rounded border border-zinc-200 px-2 py-1 text-sm"
        />
        <input
          type="text"
          value={delivery.phone ?? ""}
          onChange={(e) => updateField("phone", e.target.value || undefined)}
          placeholder="Phone"
          className="mt-1 w-full rounded border border-zinc-200 px-2 py-1 text-xs text-zinc-600"
        />
        <input
          type="text"
          value={delivery.altPhone ?? ""}
          onChange={(e) => updateField("altPhone", e.target.value || undefined)}
          placeholder="Second phone"
          className="mt-1 w-full rounded border border-zinc-200 px-2 py-1 text-xs text-zinc-600"
        />
        <select
          value={delivery.contactMethod ?? ""}
          onChange={(e) =>
            updateField(
              "contactMethod",
              (e.target.value || undefined) as ContactMethod | undefined,
            )
          }
          title="Call or text?"
          className="mt-1 w-full rounded border border-zinc-200 px-2 py-1 text-xs text-zinc-600"
        >
          <option value="">Call or text: unknown</option>
          <option value="call">Call</option>
          <option value="text">Text</option>
          <option value="either">Either</option>
        </select>
        <input
          type="text"
          value={delivery.language ?? ""}
          onChange={(e) => updateField("language", e.target.value || undefined)}
          placeholder="Language(s), comma-separated"
          className="mt-1 w-full rounded border border-zinc-200 px-2 py-1 text-xs text-zinc-600"
        />
      </td>
      <td className="px-3 py-2">
        <div className="flex gap-1">
          <input
            type="text"
            value={delivery.address}
            onChange={(e) => updateField("address", e.target.value)}
            placeholder="Street address"
            className="w-full min-w-[10rem] rounded border border-zinc-200 px-2 py-1 text-sm"
          />
          <button
            type="button"
            onClick={onLookUpAddress}
            disabled={delivery.address.trim() === ""}
            title="Move the pin to this address"
            className="shrink-0 rounded border border-zinc-200 px-2 py-1 text-xs font-medium text-zinc-600 hover:bg-zinc-50 disabled:opacity-40"
          >
            Look up
          </button>
        </div>
        <input
          type="text"
          value={delivery.unit ?? ""}
          onChange={(e) => updateField("unit", e.target.value || undefined)}
          placeholder="Apt / floor / unit"
          className="mt-1 w-full rounded border border-zinc-200 px-2 py-1 text-xs text-zinc-600"
        />
        <div className="mt-1 flex gap-1">
          <input
            type="number"
            step="any"
            value={delivery.latitude}
            onChange={(e) =>
              updateField("latitude", parseFloat(e.target.value) || 0)
            }
            placeholder="Lat"
            title="Latitude"
            className="w-full rounded border border-zinc-200 px-2 py-1 text-xs"
          />
          <input
            type="number"
            step="any"
            value={delivery.longitude}
            onChange={(e) =>
              updateField("longitude", parseFloat(e.target.value) || 0)
            }
            placeholder="Lng"
            title="Longitude"
            className="w-full rounded border border-zinc-200 px-2 py-1 text-xs"
          />
        </div>
        <input
          type="text"
          value={delivery.deliveryInstructions ?? ""}
          onChange={(e) =>
            updateField("deliveryInstructions", e.target.value || undefined)
          }
          placeholder="Delivery instructions"
          className="mt-1 w-full rounded border border-zinc-200 px-2 py-1 text-xs text-zinc-600"
        />
        <input
          type="text"
          value={delivery.notes ?? ""}
          onChange={(e) => updateField("notes", e.target.value || undefined)}
          placeholder="Extra notes"
          className="mt-1 w-full rounded border border-zinc-200 px-2 py-1 text-xs text-zinc-600"
        />
      </td>
      <td className="px-3 py-2">
        <div className="text-sm text-zinc-600">{routeName}</div>
        <button
          type="button"
          onClick={onRemove}
          className="mt-2 text-xs text-red-600 hover:text-red-800"
        >
          Remove
        </button>
      </td>
    </tr>
  );
}

export function DeliveryTable({
  deliveries,
  routes,
  unassigned,
  onUpdate,
  onAdd,
  onRemove,
  onLookUpAddress,
}: DeliveryTableProps) {
  return (
    <section className="rounded-lg border border-zinc-200 bg-white">
      <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-zinc-500">
          Deliveries ({deliveries.length})
        </h2>
        <button
          type="button"
          onClick={onAdd}
          className="rounded border border-zinc-300 px-2 py-1 text-xs font-medium hover:bg-zinc-50"
        >
          + Add
        </button>
      </div>
      <div className="max-h-80 overflow-auto">
        <table className="w-full text-left text-sm">
          <thead className="sticky top-0 bg-zinc-50 text-xs uppercase text-zinc-500">
            <tr>
              <th className="px-3 py-2 font-medium">Recipient</th>
              <th className="px-3 py-2 font-medium">Address / Coords</th>
              <th className="px-3 py-2 font-medium">Route</th>
            </tr>
          </thead>
          <tbody>
            {deliveries.map((delivery) => (
              <DeliveryRow
                key={delivery.id}
                delivery={delivery}
                routeName={findRouteName(delivery.id, routes, unassigned)}
                onUpdate={onUpdate}
                onRemove={() => onRemove(delivery.id)}
                onLookUpAddress={() => onLookUpAddress(delivery)}
              />
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

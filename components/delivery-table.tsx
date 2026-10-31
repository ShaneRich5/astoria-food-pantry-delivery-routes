"use client";

import type { Delivery, Route } from "@/lib/types";

interface DeliveryTableProps {
  deliveries: Delivery[];
  routes: Route[];
  unassigned: Delivery[];
  onEdit: (deliveryId: string) => void;
  onAdd: () => void;
  onRemove: (deliveryId: string) => void;
}

export function findRouteName(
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
  onEdit,
  onRemove,
}: {
  delivery: Delivery;
  routeName: string;
  onEdit: () => void;
  onRemove: () => void;
}) {
  return (
    <tr className="border-t border-zinc-100 align-top">
      <td className="px-3 py-2">
        <div className="font-medium">
          {delivery.recipientName || (
            <span className="text-zinc-400">No name</span>
          )}
        </div>
        {delivery.phone && (
          <div className="text-xs text-zinc-500">{delivery.phone}</div>
        )}
      </td>
      <td className="px-3 py-2">
        <div>
          {delivery.address || (
            <span className="text-zinc-400">No address</span>
          )}
        </div>
        {delivery.unit && (
          <div className="text-xs text-zinc-500">{delivery.unit}</div>
        )}
      </td>
      <td className="px-3 py-2">
        <div className="text-zinc-600">{routeName}</div>
        <div className="mt-1 flex gap-2 text-xs">
          <button
            type="button"
            onClick={onEdit}
            className="font-medium text-zinc-700 hover:text-zinc-900"
          >
            Edit
          </button>
          <button
            type="button"
            onClick={onRemove}
            className="text-red-600 hover:text-red-800"
          >
            Remove
          </button>
        </div>
      </td>
    </tr>
  );
}

export function DeliveryTable({
  deliveries,
  routes,
  unassigned,
  onEdit,
  onAdd,
  onRemove,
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
              <th className="px-3 py-2 font-medium">Address</th>
              <th className="px-3 py-2 font-medium">Route</th>
            </tr>
          </thead>
          <tbody>
            {deliveries.map((delivery) => (
              <DeliveryRow
                key={delivery.id}
                delivery={delivery}
                routeName={findRouteName(delivery.id, routes, unassigned)}
                onEdit={() => onEdit(delivery.id)}
                onRemove={() => onRemove(delivery.id)}
              />
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

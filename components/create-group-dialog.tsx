"use client";

import { useEffect, useRef, useState } from "react";
import { getRouteColor, ROUTE_COLOR_COUNT } from "@/lib/colors";
import { plural } from "@/lib/planTotals";
import { nextFreeColor } from "@/lib/routeEdits";
import { nextRouteName, ROUTE_TYPE_LABEL } from "@/lib/routeNames";
import { CART_SUGGESTED_FROM_BAGS, ROUTE_TYPES } from "@/lib/types";
import type { Route, RouteType } from "@/lib/types";

export interface NewGroup {
  name: string;
  color: string;
  type: RouteType;
  /** Walking groups only: they take a cart and bring it back. */
  cart: boolean;
}

interface CreateGroupDialogProps {
  routes: Route[];
  /** Deliveries that will go into the group, if any were picked. */
  deliveryCount: number;
  bagCount: number;
  onCreate: (group: NewGroup) => void;
  onCancel: () => void;
}

const PALETTE = Array.from({ length: ROUTE_COLOR_COUNT }, (_, i) =>
  getRouteColor(i),
);

/** Name, color and travel mode for a new group. */
export function CreateGroupDialog({
  routes,
  deliveryCount,
  bagCount,
  onCreate,
  onCancel,
}: CreateGroupDialogProps) {
  const [type, setType] = useState<RouteType>("walk");
  const [cart, setCart] = useState(false);
  const [color, setColor] = useState(() => nextFreeColor(routes));
  // Until someone types a name, it follows the travel mode ("Walker 3",
  // "Driver 1", …).
  const [typedName, setTypedName] = useState<string | null>(null);
  const name = typedName ?? nextRouteName(routes, type);
  const nameInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    nameInput.current?.select();
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onCancel();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onCancel]);

  const usedColors = new Set(routes.map((r) => r.color));

  function submit(e: React.FormEvent) {
    e.preventDefault();
    onCreate({
      name: name.trim() || nextRouteName(routes, type),
      color,
      type,
      cart: type === "walk" && cart,
    });
  }

  return (
    <div
      className="fixed inset-0 z-[1200] flex items-end justify-center bg-black/30 p-0 sm:items-center sm:p-4"
      onClick={onCancel}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-group-title"
        onSubmit={submit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm space-y-4 rounded-t-xl bg-white p-4 shadow-xl sm:rounded-xl"
      >
        <div>
          <h2 id="create-group-title" className="text-base font-semibold">
            Create group
          </h2>
          <p className="text-sm text-zinc-500">
            {deliveryCount > 0
              ? `With the ${plural(deliveryCount, "delivery", "deliveries")} you picked (${plural(bagCount, "bag")}).`
              : "Empty for now. Tap pins on the map to fill it."}
          </p>
        </div>

        <label className="block text-sm font-medium text-zinc-700">
          Name
          <input
            ref={nameInput}
            type="text"
            value={name}
            onChange={(e) => setTypedName(e.target.value)}
            className="mt-1 w-full rounded border border-zinc-300 px-3 py-2 text-sm font-normal"
          />
        </label>

        <fieldset>
          <legend className="text-sm font-medium text-zinc-700">
            How they travel
          </legend>
          <div className="mt-1 grid grid-cols-3 gap-1">
            {ROUTE_TYPES.map((option) => (
              <label
                key={option}
                className={`cursor-pointer rounded border px-1 py-2 text-center text-sm ${
                  type === option
                    ? "border-zinc-900 bg-zinc-900 text-white"
                    : "border-zinc-300 hover:bg-zinc-50"
                }`}
              >
                <input
                  type="radio"
                  name="group-type"
                  value={option}
                  checked={type === option}
                  onChange={() => setType(option)}
                  className="sr-only"
                />
                {ROUTE_TYPE_LABEL[option]}
              </label>
            ))}
          </div>
          {type === "walk" && (
            <label className="mt-2 flex items-start gap-2 text-sm text-zinc-700">
              <input
                type="checkbox"
                checked={cart}
                onChange={(e) => setCart(e.target.checked)}
                className="mt-0.5 h-4 w-4"
              />
              <span>
                Taking a cart
                <span className="block text-xs text-zinc-500">
                  {bagCount >= CART_SUGGESTED_FROM_BAGS
                    ? `${plural(bagCount, "bag")}: offer a cart if one is free. `
                    : ""}
                  They bring it back, so the route ends at the pantry.
                </span>
              </span>
            </label>
          )}
        </fieldset>

        <fieldset>
          <legend className="text-sm font-medium text-zinc-700">Color</legend>
          <div className="mt-1 flex flex-wrap gap-2">
            {PALETTE.map((option, index) => (
              <label
                key={option}
                title={usedColors.has(option) ? "Already used by a group" : ""}
                className="cursor-pointer"
              >
                <input
                  type="radio"
                  name="group-color"
                  value={option}
                  checked={color === option}
                  onChange={() => setColor(option)}
                  aria-label={`Color ${index + 1}${usedColors.has(option) ? " (in use)" : ""}`}
                  className="peer sr-only"
                />
                <span
                  className="block h-8 w-8 rounded-full ring-offset-2 peer-checked:ring-2 peer-checked:ring-zinc-900 peer-focus-visible:ring-2 peer-focus-visible:ring-zinc-400"
                  style={{
                    backgroundColor: option,
                    opacity:
                      usedColors.has(option) && color !== option ? 0.45 : 1,
                  }}
                />
              </label>
            ))}
          </div>
        </fieldset>

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="rounded border border-zinc-300 px-4 py-2 text-sm font-medium hover:bg-zinc-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800"
          >
            Create group
          </button>
        </div>
      </form>
    </div>
  );
}

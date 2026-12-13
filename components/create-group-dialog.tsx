"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { display } from "@/app/fonts";
import { Icon } from "@/components/pantry-icons";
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

  const dialogRef = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const dialog = dialogRef.current!;
    dialog.showModal();
    nameInput.current?.select();
    return () => dialog.close();
  }, []);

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
    <dialog
      ref={dialogRef}
      aria-labelledby="create-group-title"
      onCancel={onCancel}
      onClick={(event) => {
        if (event.target === event.currentTarget) onCancel();
      }}
      className="m-auto max-h-[92dvh] w-[min(26rem,94vw)] rounded-2xl bg-white p-0 text-[#113d35] shadow-xl backdrop:bg-[#0f312e]/40"
    >
      <form onSubmit={submit} className="space-y-4 p-5">
        <div>
          <h2
            id="create-group-title"
            className={`${display.className} flex items-center gap-2.5 text-2xl`}
          >
            <span className="rounded-xl bg-purple-100 p-2 text-purple-700">
              <Icon name="route" />
            </span>
            Create group
          </h2>
          <p className="mt-2 text-sm text-zinc-600">
            {deliveryCount > 0
              ? `${plural(deliveryCount, "delivery", "deliveries")} picked · ${plural(bagCount, "bag")}`
              : "Once you create the group, tap pins to add stops."}
          </p>
        </div>

        <label className="block text-sm font-semibold">
          Name
          <input
            ref={nameInput}
            type="text"
            value={name}
            onChange={(e) => setTypedName(e.target.value)}
            className="mt-1 min-h-11 w-full rounded-lg border border-zinc-300 px-3 py-2 text-base font-normal"
          />
        </label>

        <fieldset>
          <legend className="text-sm font-semibold">How they travel</legend>
          <div className="mt-1 grid grid-cols-3 gap-1">
            {ROUTE_TYPES.map((option) => (
              <label
                key={option}
                className={`flex min-h-11 cursor-pointer items-center justify-center gap-1 rounded-lg border px-1 text-sm has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-blue-700 ${
                  type === option
                    ? "border-[#006d5c] bg-[#006d5c] text-white"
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
                {type === option && <Icon name="check" size={14} />}
                {ROUTE_TYPE_LABEL[option]}
              </label>
            ))}
          </div>
          {type === "walk" && (
            <label className="mt-2 flex cursor-pointer items-start gap-2 rounded-lg bg-[#f0f8f5] p-2.5 text-sm text-zinc-700">
              <input
                type="checkbox"
                checked={cart}
                onChange={(e) => setCart(e.target.checked)}
                className="mt-0.5 h-4 w-4"
              />
              <span>
                Taking a cart
                <span className="block text-[13px] leading-5 text-zinc-600">
                  {bagCount >= CART_SUGGESTED_FROM_BAGS
                    ? `${plural(bagCount, "bag")}: offer a cart if one is free. `
                    : ""}
                  The route ends at the pantry to return the cart.
                </span>
              </span>
            </label>
          )}
        </fieldset>

        <fieldset>
          <legend className="text-sm font-semibold">Color</legend>
          <div className="mt-2 flex flex-wrap gap-3">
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
                  className="block h-8 w-8 rounded-full ring-offset-2 peer-checked:ring-2 peer-checked:ring-zinc-900 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-5 peer-focus-visible:outline-blue-700"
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
          <button type="button" onClick={onCancel} className="plan-button">
            Cancel
          </button>
          <button type="submit" className="plan-button primary">
            Create group
          </button>
        </div>
      </form>
    </dialog>
  );
}

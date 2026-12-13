"use client";

import { display } from "@/app/fonts";
import { useEffect, useRef } from "react";
import { isTourActive } from "@/lib/onboarding/tour-progress";
import type { ContactMethod, Delivery } from "@/lib/types";

interface DeliveryEditorProps {
  delivery: Delivery;
  notice: React.ReactNode;
  /** Route the delivery is on, or "Unassigned". */
  routeName: string;
  onUpdate: (delivery: Delivery) => void;
  onRemove: () => void;
  onClose: () => void;
  /** Moves the delivery's pin to wherever its address is. */
  onLookUpAddress: () => void;
}

const INPUT_CLASS =
  "mt-1 min-h-10 w-full rounded-lg border border-zinc-300 px-2 py-1.5 text-base font-normal lg:text-sm";

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block min-w-0 text-[13px] font-semibold text-zinc-700">
      {label}
      {children}
    </label>
  );
}

/**
 * Every field of one delivery. On desktop it docks as a column beside the
 * map, which narrows to fit, so pins and the map's buttons stay usable;
 * on smaller screens it covers the page. Edits apply as you type, like the
 * rest of the planner; Esc or Done closes it.
 */
export function DeliveryEditor({
  delivery,
  notice,
  routeName,
  onUpdate,
  onRemove,
  onClose,
  onLookUpAddress,
}: DeliveryEditorProps) {
  const nameInput = useRef<HTMLInputElement>(null);

  // Start in the name field — new deliveries open here with it empty.
  useEffect(() => {
    nameInput.current?.focus();
  }, [delivery.id]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !isTourActive()) onClose();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  function updateField<K extends keyof Delivery>(field: K, value: Delivery[K]) {
    onUpdate({ ...delivery, [field]: value });
  }

  function text(field: keyof Delivery) {
    return (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      updateField(field, e.target.value || undefined);
  }

  function handleRemove() {
    const name = delivery.recipientName || "this recipient";
    if (
      window.confirm(
        `Delete the delivery for ${name}? It's removed from its route and the delivery list.`,
      )
    ) {
      onRemove();
    }
  }

  return (
    <aside
      aria-label="Edit delivery"
      className="delivery-editor fixed inset-0 z-[1100] flex flex-col bg-white lg:sticky lg:top-3 lg:z-auto lg:h-[max(520px,100dvh-213px)] lg:w-96 lg:shrink-0 lg:rounded-2xl lg:border lg:border-zinc-200"
    >
      <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-3">
        <div className="min-w-0">
          <h2 className={`${display.className} text-xl`}>Edit delivery</h2>
          <p className="truncate text-[13px] text-zinc-600">
            {routeName} · Changes save as you type.
          </p>
        </div>
        <button type="button" onClick={onClose} className="plan-button primary">
          Done
        </button>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
        <Field label="Name">
          <input
            ref={nameInput}
            type="text"
            value={delivery.recipientName}
            onChange={(e) => updateField("recipientName", e.target.value)}
            className={INPUT_CLASS}
          />
        </Field>
        <div className="flex items-end gap-2">
          <div className="flex-1">
            <Field label="Address">
              <input
                type="text"
                value={delivery.address}
                onChange={(e) => updateField("address", e.target.value)}
                className={INPUT_CLASS}
              />
            </Field>
          </div>
          <button
            type="button"
            onClick={onLookUpAddress}
            disabled={delivery.address.trim() === ""}
            title="Move the pin to this address"
            className="plan-button shrink-0"
          >
            Look up
          </button>
        </div>
        {notice}
        <div className="grid grid-cols-[1fr_6rem] gap-2">
          <Field label="Apt / floor / unit">
            <input
              type="text"
              value={delivery.unit ?? ""}
              onChange={text("unit")}
              className={INPUT_CLASS}
            />
          </Field>
          <Field label="Bags">
            <input
              type="number"
              min={1}
              step={1}
              value={delivery.bags ?? 1}
              onChange={(e) => {
                const bags = parseInt(e.target.value, 10);
                updateField("bags", bags > 1 ? bags : undefined);
              }}
              className={INPUT_CLASS}
            />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Latitude">
            <input
              type="number"
              step="any"
              value={delivery.latitude}
              onChange={(e) =>
                updateField("latitude", parseFloat(e.target.value) || 0)
              }
              className={INPUT_CLASS}
            />
          </Field>
          <Field label="Longitude">
            <input
              type="number"
              step="any"
              value={delivery.longitude}
              onChange={(e) =>
                updateField("longitude", parseFloat(e.target.value) || 0)
              }
              className={INPUT_CLASS}
            />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Phone">
            <input
              type="tel"
              value={delivery.phone ?? ""}
              onChange={text("phone")}
              className={INPUT_CLASS}
            />
          </Field>
          <Field label="Second phone">
            <input
              type="tel"
              value={delivery.altPhone ?? ""}
              onChange={text("altPhone")}
              className={INPUT_CLASS}
            />
          </Field>
        </div>
        <Field label="Call or text?">
          <select
            value={delivery.contactMethod ?? ""}
            onChange={(e) =>
              updateField(
                "contactMethod",
                (e.target.value || undefined) as ContactMethod | undefined,
              )
            }
            className={`${INPUT_CLASS} bg-white`}
          >
            <option value="">Unknown</option>
            <option value="call">Call</option>
            <option value="text">Text</option>
            <option value="either">Either</option>
          </select>
        </Field>
        <Field label="Languages (comma-separated)">
          <input
            type="text"
            value={delivery.language ?? ""}
            onChange={text("language")}
            className={INPUT_CLASS}
          />
        </Field>
        <Field label="Delivery instructions">
          <textarea
            rows={2}
            value={delivery.deliveryInstructions ?? ""}
            onChange={text("deliveryInstructions")}
            className={INPUT_CLASS}
          />
        </Field>
        <Field label="Notes">
          <textarea
            rows={3}
            value={delivery.notes ?? ""}
            onChange={text("notes")}
            className={INPUT_CLASS}
          />
        </Field>
      </div>

      <div className="border-t border-zinc-200 px-4 py-3">
        <button
          type="button"
          onClick={handleRemove}
          className="min-h-10 rounded-lg border border-red-200 px-3 py-1.5 text-sm font-medium text-red-700 hover:bg-red-50"
        >
          Delete delivery
        </button>
      </div>
    </aside>
  );
}

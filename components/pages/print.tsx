"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { loadPlannerState } from "@/lib/storage";
import { PANTRY } from "@/lib/types";
import type { Route } from "@/lib/types";

export function Print() {
  const [routes, setRoutes] = useState<Route[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function init() {
      const state = loadPlannerState();
      if (cancelled) return;
      setRoutes(state?.routes ?? []);
      setReady(true);
    }

    void init();
    return () => {
      cancelled = true;
    };
  }, []);

  if (!ready) {
    return (
      <div className="flex flex-1 items-center justify-center text-sm text-zinc-500">
        Loading…
      </div>
    );
  }

  if (routes.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 text-sm text-zinc-500">
        <p>No routes to print. Generate routes on the home page first.</p>
        <Link href="/" className="text-zinc-900 underline">
          Back to planner
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col">
      <header className="flex items-center justify-between border-b border-zinc-200 bg-white px-6 py-3 print:hidden">
        <h1 className="text-lg font-semibold">Print Route Sheets</h1>
        <div className="flex gap-3">
          <Link
            href="/"
            className="rounded border border-zinc-300 px-4 py-2 text-sm hover:bg-zinc-50"
          >
            Back
          </Link>
          <button
            type="button"
            onClick={() => window.print()}
            className="rounded bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800"
          >
            Print
          </button>
        </div>
      </header>

      <div className="flex-1 bg-zinc-100 p-6 print:bg-white print:p-0">
        {routes.map((route) => (
          <article
            key={route.id}
            className="mb-6 break-after-page rounded-lg border border-zinc-200 bg-white p-8 print:mb-0 print:rounded-none print:border-0"
          >
            <header
              className="mb-6 border-b-2 pb-4"
              style={{ borderColor: route.color }}
            >
              <h2 className="text-2xl font-bold">{route.name}</h2>
              <p className="text-sm text-zinc-500 capitalize">
                {route.type} route
              </p>
              <p className="mt-2 text-sm">
                <strong>Start:</strong> {PANTRY.name} — {PANTRY.address}
              </p>
            </header>

            <ol className="space-y-6">
              {route.stops.map((stop) => (
                <li key={stop.delivery.id} className="flex gap-4">
                  <span
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white"
                    style={{ backgroundColor: route.color }}
                  >
                    {stop.order}
                  </span>
                  <div>
                    <h3 className="text-lg font-semibold">
                      {stop.delivery.recipientName}
                    </h3>
                    <p className="text-zinc-700">{stop.delivery.address}</p>
                    {stop.delivery.phone && (
                      <p className="mt-1 text-sm text-zinc-600">
                        Phone: {stop.delivery.phone}
                      </p>
                    )}
                    {stop.delivery.language && (
                      <p className="text-sm text-zinc-600">
                        Language: {stop.delivery.language}
                      </p>
                    )}
                    {stop.delivery.deliveryInstructions && (
                      <p className="mt-2 rounded bg-zinc-50 px-3 py-2 text-sm">
                        <strong>Instructions:</strong>{" "}
                        {stop.delivery.deliveryInstructions}
                      </p>
                    )}
                  </div>
                </li>
              ))}
            </ol>

            <footer className="mt-8 border-t border-zinc-200 pt-4 text-sm text-zinc-500">
              Return to {PANTRY.name} after final delivery.
            </footer>
          </article>
        ))}
      </div>
    </div>
  );
}

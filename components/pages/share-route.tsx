"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { SharedRouteView } from "@/components/shared-route-view";
import { buildRouteSheets } from "@/lib/route-sheet";
import {
  DEFAULT_SHARE_OPTIONS,
  minimizeSheet,
  routeFileName,
  routeSheetToHtml,
  routeSheetToText,
  type ShareOptions,
} from "@/lib/share-route";
import { getStorageAdapter } from "@/lib/storage";
import { PANTRY } from "@/lib/types";
import type { Route } from "@/lib/types";

/** Query parameter holding the route to share; only ever a route id. */
const ROUTE_PARAM = "route";

const BUTTON =
  "rounded border border-zinc-300 bg-white px-4 py-2 text-sm font-medium hover:bg-zinc-50 disabled:opacity-50";

/**
 * Organizer's page for sending one group's route to a volunteer. Reads the
 * plan saved in this browser; nothing is uploaded. The route goes out only
 * as text or a file the organizer sends through their own phone or email.
 */
export function ShareRoute() {
  const router = useRouter();
  const pathname = usePathname();
  const routeId = useSearchParams().get(ROUTE_PARAM);
  const [routes, setRoutes] = useState<Route[] | null>(null);
  const [options, setOptions] = useState<ShareOptions>(DEFAULT_SHARE_OPTIONS);
  const [now, setNow] = useState(() => new Date());
  const [status, setStatus] = useState("");
  const [canShareText, setCanShareText] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const state = await getStorageAdapter().load();
      if (cancelled) return;
      setRoutes(state?.routes ?? []);
      setNow(new Date());
      setCanShareText(typeof navigator.share === "function");
    }
    void load();
    const onStorage = () => void load();
    window.addEventListener("storage", onStorage);
    return () => {
      cancelled = true;
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const allSheets = useMemo(
    () => buildRouteSheets(routes ?? [], PANTRY),
    [routes],
  );
  const sheet = allSheets.find((s) => s.id === routeId) ?? null;
  const shared = sheet ? minimizeSheet(sheet, options) : null;

  function selectRoute(id: string) {
    setStatus("");
    const query = id ? `?${new URLSearchParams({ [ROUTE_PARAM]: id })}` : "";
    router.replace(`${pathname}${query}`);
  }

  /** Each send is its own snapshot, stamped with the time it was made. */
  function snapshot() {
    const createdAt = new Date();
    setNow(createdAt);
    return createdAt;
  }

  async function shareText() {
    if (!sheet) return;
    const text = routeSheetToText(sheet, options, snapshot());
    try {
      await navigator.share({ title: `${sheet.name} route`, text });
      setStatus("Shared. This copy won't change if you edit the plan.");
    } catch (error) {
      if ((error as Error).name !== "AbortError") {
        setStatus("Couldn't open sharing. Try Copy as text instead.");
      }
    }
  }

  async function copyText() {
    if (!sheet) return;
    const text = routeSheetToText(sheet, options, snapshot());
    try {
      await navigator.clipboard.writeText(text);
      setStatus("Copied. Paste it into a text or email to the volunteer.");
    } catch {
      setStatus("Couldn't copy. Your browser may have blocked it.");
    }
  }

  async function saveFile() {
    if (!sheet) return;
    const createdAt = snapshot();
    const html = routeSheetToHtml(sheet, options, createdAt);
    const name = routeFileName(sheet, createdAt);
    const file = new File([html], name, { type: "text/html" });
    // On phones, send the file straight to a chat or email app.
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: `${sheet.name} route` });
        setStatus("Shared the route file.");
        return;
      } catch (error) {
        if ((error as Error).name === "AbortError") return;
      }
    }
    const url = URL.createObjectURL(file);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatus(`Saved ${name}. Attach it to a text or email.`);
  }

  if (routes === null) {
    return (
      <div className="flex flex-1 items-center justify-center text-sm text-zinc-500">
        Loading…
      </div>
    );
  }

  if (allSheets.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-sm text-zinc-600">
        <p>No routes to share yet. Make routes in the planner first.</p>
        <Link href="/" className="text-zinc-900 underline">
          Back to planner
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col bg-zinc-100">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 bg-white px-4 py-3">
        <div>
          <h1 className="text-lg font-semibold">Share a route</h1>
          <p className="text-xs text-zinc-500">
            Sends one route as a snapshot. Nothing is uploaded; you choose who
            gets it.
          </p>
        </div>
        <Link href="/" className={BUTTON}>
          Back
        </Link>
      </header>

      <div className="flex flex-col items-center gap-4 p-4">
        <section className="flex w-full max-w-md flex-col gap-3 rounded-lg border border-zinc-300 bg-white p-4">
          <label className="flex flex-col gap-1 text-sm font-medium">
            Route
            <select
              value={sheet ? sheet.id : ""}
              onChange={(e) => selectRoute(e.target.value)}
              className="rounded border border-zinc-300 px-2 py-2 font-normal"
            >
              <option value="">Choose a route…</option>
              {allSheets.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.stopCount} stops)
                </option>
              ))}
            </select>
          </label>
          {routeId && !sheet && (
            <p className="text-sm text-red-700">
              That route isn&apos;t in the plan anymore. Choose another.
            </p>
          )}

          <fieldset className="flex flex-col gap-1 text-sm">
            <legend className="mb-1 font-medium">Also include</legend>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={options.includePhones}
                onChange={(e) =>
                  setOptions((o) => ({ ...o, includePhones: e.target.checked }))
                }
              />
              Phone numbers
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={options.includeNotes}
                onChange={(e) =>
                  setOptions((o) => ({ ...o, includeNotes: e.target.checked }))
                }
              />
              Organizer notes
            </label>
            <p className="text-xs text-zinc-500">
              Addresses, names, bag counts and delivery instructions are always
              included. Only include what the volunteer needs.
            </p>
          </fieldset>

          <div className="flex flex-wrap gap-2">
            {canShareText && (
              <button
                type="button"
                onClick={shareText}
                disabled={!sheet}
                className="rounded bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-50"
              >
                Share…
              </button>
            )}
            <button
              type="button"
              onClick={copyText}
              disabled={!sheet}
              className={BUTTON}
            >
              Copy as text
            </button>
            <button
              type="button"
              onClick={saveFile}
              disabled={!sheet}
              className={BUTTON}
            >
              Save route file
            </button>
          </div>
          <p role="status" className="min-h-5 text-sm text-zinc-700">
            {status}
          </p>
        </section>

        {shared && (
          <>
            <h2 className="text-sm font-medium text-zinc-600">
              What the volunteer will see
            </h2>
            <SharedRouteView sheet={shared} createdAt={now} />
          </>
        )}
      </div>
    </div>
  );
}

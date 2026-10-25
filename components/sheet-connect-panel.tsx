"use client";

import { useState } from "react";
import {
  googleSheetUrl,
  parseSheetLink,
  plannerQuery,
  type SheetRef,
} from "@/lib/sheets/sheetLink";
import type { SheetSnapshot } from "@/lib/sheets/types";

interface SheetConnectPanelProps {
  sheet: SheetSnapshot | null;
  /** A sheet the page's link points to that hasn't been opened yet. */
  pendingRef: SheetRef | null;
  configured: boolean;
  busy: boolean;
  onOpen: (ref: SheetRef) => void;
  onChoose: () => void;
}

export function SheetConnectPanel({
  sheet,
  pendingRef,
  configured,
  busy,
  onOpen,
  onChoose,
}: SheetConnectPanelProps) {
  const [link, setLink] = useState("");
  const [linkError, setLinkError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [showForm, setShowForm] = useState(false);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const ref = parseSheetLink(link);
    if (!ref) {
      setLinkError(
        "That isn't a Google Sheets link — copy it from the sheet's address bar.",
      );
      return;
    }
    setLinkError(null);
    onOpen(ref);
  }

  async function handleCopy() {
    if (!sheet) return;
    const url = `${window.location.origin}/${plannerQuery(sheet)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Copy this link:", url);
    }
  }

  const form = (
    <form onSubmit={handleSubmit} className="space-y-2">
      <input
        type="text"
        value={link}
        onChange={(e) => setLink(e.target.value)}
        placeholder="Paste a Google Sheets link"
        disabled={!configured || busy}
        className="w-full rounded border border-zinc-300 px-3 py-2 text-sm disabled:bg-zinc-50"
      />
      {linkError && <p className="text-xs text-red-600">{linkError}</p>}
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={!configured || busy || link.trim() === ""}
          className="flex-1 rounded bg-zinc-900 px-3 py-2 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-50"
        >
          {busy ? "Opening…" : "Open sheet"}
        </button>
        <button
          type="button"
          onClick={onChoose}
          disabled={!configured || busy}
          className="flex-1 rounded border border-zinc-300 px-3 py-2 text-sm font-medium hover:bg-zinc-50 disabled:opacity-50"
        >
          Choose from Drive
        </button>
      </div>
    </form>
  );

  return (
    <section className="space-y-3 rounded-lg border border-zinc-200 bg-white p-4">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-zinc-500">
        Google Sheet
      </h2>

      {!configured && (
        <p className="text-xs text-zinc-500">
          Google sign-in isn&apos;t set up for this site yet, so sheets
          can&apos;t be opened — see docs/google-sheets.md.
        </p>
      )}

      {pendingRef && configured && (
        <div className="space-y-2 rounded border border-blue-200 bg-blue-50 p-3">
          <p className="text-xs text-blue-900">
            This link opens a Google Sheet. Sign in with a Google account that
            has access to it.
            {sheet && " It replaces the plan you have open."}
          </p>
          <button
            type="button"
            onClick={() => onOpen(pendingRef)}
            disabled={busy}
            className="w-full rounded bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {busy ? "Opening…" : "Sign in with Google to open it"}
          </button>
        </div>
      )}

      {sheet ? (
        <>
          <div className="text-sm">
            <a
              href={googleSheetUrl(sheet)}
              target="_blank"
              rel="noreferrer"
              className="font-medium text-blue-700 hover:underline"
            >
              {sheet.spreadsheetTitle}
            </a>
            <span className="text-zinc-500"> › {sheet.tabTitle}</span>
          </div>
          <button
            type="button"
            onClick={handleCopy}
            className="w-full rounded border border-zinc-300 px-3 py-2 text-sm font-medium hover:bg-zinc-50"
          >
            {copied ? "Link copied" : "Copy planner link"}
          </button>
          <p className="text-xs text-zinc-500">
            Whoever opens the link signs in with Google, and can only see the
            plan if their account has access to the sheet.
          </p>
          {showForm ? (
            form
          ) : (
            <button
              type="button"
              onClick={() => setShowForm(true)}
              className="text-xs text-zinc-500 underline hover:text-zinc-700"
            >
              Open a different sheet
            </button>
          )}
        </>
      ) : (
        !pendingRef && form
      )}
    </section>
  );
}

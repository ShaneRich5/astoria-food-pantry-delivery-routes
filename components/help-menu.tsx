"use client";

import "driver.js/dist/driver.css";
import type { Driver } from "driver.js";
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { startOverviewTour } from "@/lib/onboarding/overview-tour";
import {
  hasCompletedOverviewTour,
  markOverviewTourCompleted,
} from "@/lib/onboarding/tour-progress";

/** Always the public guide, never the planner's own URL: that can carry a
 * Google Sheet link in its query string. */
const GUIDE_PATH = "/guide";

const itemClass =
  "block w-full px-3 py-2 text-left text-sm text-zinc-800 hover:bg-zinc-50 focus:bg-teal-50 focus:outline-none";

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to the older approach.
  }
  try {
    const field = document.createElement("textarea");
    field.value = text;
    field.setAttribute("readonly", "");
    field.style.position = "fixed";
    field.style.opacity = "0";
    document.body.appendChild(field);
    field.select();
    const copied = document.execCommand("copy");
    field.remove();
    return copied;
  } catch {
    return false;
  }
}

/**
 * The header's Help & Getting Started menu: start or replay the overview
 * walkthrough, open the user guide, or copy a link to it.
 *
 * The walkthrough only starts when someone asks for it here. Finishing it
 * is remembered (so the menu says "Replay"); skipping it is not.
 */
export function HelpMenu({ className }: { className: string }) {
  const [open, setOpen] = useState(false);
  // The planner only renders this after it has loaded in the browser, so
  // localStorage is there to read.
  const [completed, setCompleted] = useState(hasCompletedOverviewTour);
  const [status, setStatus] = useState("");
  const button = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const tour = useRef<Driver | null>(null);
  const starting = useRef(false);
  const menuId = useId();

  // Leaving the planner mid-tour takes the overlay with it.
  useEffect(() => {
    return () => {
      tour.current?.destroy();
      tour.current = null;
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    menu.current?.querySelector<HTMLElement>("[role='menuitem']")?.focus();
    function onPointerDown(e: PointerEvent) {
      const target = e.target as Node;
      if (menu.current?.contains(target) || button.current?.contains(target))
        return;
      setOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  useEffect(() => {
    if (!status) return;
    const timer = window.setTimeout(() => setStatus(""), 6000);
    return () => window.clearTimeout(timer);
  }, [status]);

  function closeMenu(returnFocus: boolean) {
    setOpen(false);
    if (returnFocus) button.current?.focus();
  }

  async function handleStartTour() {
    closeMenu(false);
    if (starting.current || tour.current?.isActive()) return;
    starting.current = true;
    try {
      tour.current = await startOverviewTour({
        onFinish: () => {
          markOverviewTourCompleted();
          setCompleted(true);
        },
        onClose: () => {
          tour.current = null;
          if (button.current?.isConnected) button.current.focus();
        },
      });
    } catch {
      setStatus("The walkthrough couldn't start. Try reloading the page.");
      button.current?.focus();
    } finally {
      starting.current = false;
    }
  }

  async function handleCopyLink() {
    closeMenu(true);
    const url = new URL(GUIDE_PATH, window.location.origin).toString();
    setStatus(
      (await copyText(url))
        ? "Guide link copied."
        : `Couldn't copy the link. The guide is at ${url}`,
    );
  }

  function handleMenuKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    const items = Array.from(
      menu.current?.querySelectorAll<HTMLElement>("[role='menuitem']") ?? [],
    );
    const index = items.indexOf(document.activeElement as HTMLElement);
    if (e.key === "Escape") {
      // Handled here so the planner doesn't also drop its selection.
      e.stopPropagation();
      closeMenu(true);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      items[(index + 1) % items.length]?.focus();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      items[(index - 1 + items.length) % items.length]?.focus();
    } else if (e.key === "Home") {
      e.preventDefault();
      items[0]?.focus();
    } else if (e.key === "End") {
      e.preventDefault();
      items[items.length - 1]?.focus();
    } else if (e.key === "Tab") {
      setOpen(false);
    }
  }

  return (
    <div className="relative" data-tour="help-menu">
      <button
        ref={button}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((value) => !value)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" && !open) {
            e.preventDefault();
            setOpen(true);
          }
        }}
        className={className}
      >
        Help
      </button>
      {open && (
        <div
          ref={menu}
          id={menuId}
          role="menu"
          aria-label="Help and getting started"
          onKeyDown={handleMenuKeyDown}
          className="absolute right-0 z-[1100] mt-1 w-60 overflow-hidden rounded-lg border border-zinc-200 bg-white py-1 shadow-lg min-[680px]:left-0 min-[680px]:right-auto"
        >
          <p className="px-3 pb-1 pt-2 text-xs font-semibold uppercase tracking-wide text-zinc-500">
            Getting started
          </p>
          <button
            type="button"
            role="menuitem"
            tabIndex={-1}
            onClick={() => void handleStartTour()}
            className={itemClass}
          >
            {completed ? "Replay walkthrough" : "Take the walkthrough"}
          </button>
          <Link
            href={GUIDE_PATH}
            role="menuitem"
            tabIndex={-1}
            className={itemClass}
          >
            Read the user guide
          </Link>
          <button
            type="button"
            role="menuitem"
            tabIndex={-1}
            onClick={() => void handleCopyLink()}
            className={itemClass}
          >
            Copy guide link
          </button>
        </div>
      )}
      {/* A live region rather than role="status": the planner's own
          messages use that role and stay the page's one status. */}
      <p
        aria-live="polite"
        data-testid="help-status"
        className={
          status
            ? "absolute right-0 z-[1100] mt-1 w-64 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-700 shadow-lg min-[680px]:left-0 min-[680px]:right-auto"
            : "sr-only"
        }
      >
        {status}
      </p>
    </div>
  );
}

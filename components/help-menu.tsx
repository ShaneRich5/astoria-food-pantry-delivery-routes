"use client";

import "driver.js/dist/driver.css";
import type { Driver } from "driver.js";
import Link from "next/link";
import { useEffect, useEffectEvent, useId, useRef, useState } from "react";
import { Icon } from "@/components/pantry-icons";
import { tourSelector } from "@/lib/onboarding/overview-steps";
import "@/app/tour.css";
import {
  hasCompletedOverviewTour,
  markOverviewTourCompleted,
} from "@/lib/onboarding/tour-progress";

/** Always the public guide, never the planner's own URL: that can carry a
 * Google Sheet link in its query string. */
const GUIDE_PATH = "/guide";

const itemClass =
  "flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-left text-sm font-medium text-[#113d35] hover:bg-zinc-50 focus:bg-teal-50";

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to the older approach.
  }
  const field = document.createElement("textarea");
  try {
    field.value = text;
    field.setAttribute("readonly", "");
    field.style.position = "fixed";
    field.style.opacity = "0";
    document.body.appendChild(field);
    field.select();
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    field.remove();
  }
}

/**
 * The header's Help & Getting Started menu: start or replay the overview
 * walkthrough, open the user guide, or copy a link to it.
 *
 * Volunteers can opt in here or from /guide. Only a finished tour changes
 * the menu label to "Replay tour".
 */
export function HelpMenu() {
  const [open, setOpen] = useState(false);
  // The planner only renders this after it has loaded in the browser, so
  // localStorage is there to read.
  const [completed, setCompleted] = useState(hasCompletedOverviewTour);
  const [status, setStatus] = useState("");
  const shortcut = useRef<HTMLButtonElement>(null);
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

  async function handleStartTour(trigger: HTMLButtonElement | null) {
    const workspace = trigger?.closest<HTMLElement>(tourSelector("workspace"));
    if (!trigger || !workspace || starting.current || tour.current?.isActive())
      return;
    closeMenu(false);
    setStatus("");
    starting.current = true;
    try {
      const { startOverviewTour } =
        await import("@/lib/onboarding/overview-tour");
      // The link to /guide may have been followed while the chunk loaded.
      if (!workspace.isConnected) return;
      tour.current = startOverviewTour(workspace, (finished) => {
        tour.current = null;
        if (finished) {
          markOverviewTourCompleted();
          setCompleted(true);
        }
        if (trigger.isConnected) {
          (trigger.getClientRects().length ? trigger : button.current)?.focus();
        }
      });
    } catch {
      setStatus("The tour couldn’t start. Try reloading the planner.");
      trigger.focus();
    } finally {
      starting.current = false;
    }
  }

  // The guide's explicit tour link is a one-time request. Remove only
  // the fragment so refreshing or returning with Back won't launch it.
  const startFromGuide = useEffectEvent(() => {
    if (window.location.hash !== "#tour") return;
    window.history.replaceState(
      window.history.state,
      "",
      window.location.pathname + window.location.search,
    );
    void handleStartTour(button.current);
  });
  useEffect(() => {
    startFromGuide();
  }, []);

  async function handleCopyLink() {
    closeMenu(true);
    const url = new URL(GUIDE_PATH, window.location.origin).toString();
    const copied = await copyText(url);
    button.current?.focus();
    setStatus(
      copied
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
    <>
      <button
        ref={shortcut}
        type="button"
        className="plan-button tour-shortcut"
        onClick={() => void handleStartTour(shortcut.current)}
      >
        <Icon name="compass" size={17} />
        {completed ? "Replay tour" : "Take a tour"}
      </button>
      <div className="relative" data-tour="help-menu">
        <button
          ref={button}
          type="button"
          aria-haspopup="menu"
          aria-expanded={open}
          aria-controls={open ? menuId : undefined}
          onClick={() => {
            setStatus("");
            setOpen((value) => !value);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown" && !open) {
              e.preventDefault();
              setStatus("");
              setOpen(true);
            }
          }}
          className="plan-button quiet"
        >
          <Icon name="question" size={17} />
          Help
          <Icon name="down" size={14} />
        </button>
        {open && (
          <div
            ref={menu}
            id={menuId}
            role="menu"
            aria-label="Help and getting started"
            onKeyDown={handleMenuKeyDown}
            className="help-flyout p-2"
          >
            <p className="px-3 pb-1 pt-2 text-xs font-semibold uppercase tracking-wide text-zinc-500">
              Getting started
            </p>
            <button
              type="button"
              role="menuitem"
              tabIndex={-1}
              onClick={() => void handleStartTour(button.current)}
              className={itemClass}
            >
              <Icon name="compass" size={18} />
              {completed ? "Replay tour" : "Take a tour"}
            </button>
            <Link
              href={GUIDE_PATH}
              role="menuitem"
              tabIndex={-1}
              className={itemClass}
            >
              <Icon name="book" size={18} />
              Read the user guide
            </Link>
            <button
              type="button"
              role="menuitem"
              tabIndex={-1}
              onClick={() => void handleCopyLink()}
              className={itemClass}
            >
              <Icon name="copy" size={18} />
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
            status ? "help-flyout p-3 text-sm wrap-anywhere" : "sr-only"
          }
        >
          {status}
        </p>
      </div>
    </>
  );
}

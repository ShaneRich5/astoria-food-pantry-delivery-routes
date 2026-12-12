import type { DriveStep, Driver } from "driver.js";
import {
  OVERVIEW_TOUR_STEPS,
  OVERVIEW_TOUR_WELCOME,
  tourSelector,
} from "./overview-steps";

const MISSING_TARGET_NOTE =
  " (This part of the planner isn't on screen right now.)";

/** The element a step points at, if it's on screen. Hidden, collapsed or
 * removed targets return null so the step shows as a centred popover
 * instead of highlighting nothing. */
export function findVisibleTarget(target: string): Element | null {
  const element = document.querySelector(tourSelector(target));
  if (!element || element.closest("[hidden], [inert]")) return null;
  if (element.getClientRects().length === 0) return null;
  if (getComputedStyle(element).visibility === "hidden") return null;
  return element;
}

/** Driver.js steps for the overview, resolved against the page as it is
 * now. Every step only highlights: clicks on the highlighted control are
 * blocked, so the tour can't import, regroup, share or print anything. */
export function buildOverviewSteps(): DriveStep[] {
  const welcome: DriveStep = {
    popover: { ...OVERVIEW_TOUR_WELCOME },
  };
  const steps = OVERVIEW_TOUR_STEPS.map((step): DriveStep => {
    const element = findVisibleTarget(step.target);
    return {
      element: element ?? undefined,
      data: { target: step.target },
      popover: {
        title: step.title,
        description: element
          ? step.description
          : step.description + MISSING_TARGET_NOTE,
        side: element ? step.side : undefined,
        align: "start",
      },
    };
  });
  return [welcome, ...steps];
}

export type OverviewTourCallbacks = {
  /** Someone reached the last step and pressed Done. */
  onFinish: () => void;
  /** The tour closed for any reason: finished, skipped, Escape, or torn
   * down because the planner unmounted. */
  onClose: () => void;
};

/**
 * Loads Driver.js on demand (it never ships in the planner's first load or
 * runs on the server) and starts the overview walkthrough.
 */
export async function startOverviewTour({
  onFinish,
  onClose,
}: OverviewTourCallbacks): Promise<Driver> {
  const { driver } = await import("driver.js");
  const tour = driver({
    steps: buildOverviewSteps(),
    showProgress: true,
    progressText: "{{current}} of {{total}}",
    nextBtnText: "Next",
    prevBtnText: "Back",
    doneBtnText: "Done",
    closeBtnLabel: "Skip walkthrough",
    popoverClass: "planner-tour",
    allowClose: true,
    allowKeyboardControl: true,
    // A stray tap on the dimmed page shouldn't end the tour; the close
    // button and Escape do.
    overlayClickBehavior: "none",
    disableActiveInteraction: true,
    smoothScroll: true,
    stagePadding: 6,
    stageRadius: 8,
    onDestroyed: (_element, _step, { reason }) => {
      if (reason === "done") onFinish();
      onClose();
    },
  });
  tour.drive();
  return tour;
}

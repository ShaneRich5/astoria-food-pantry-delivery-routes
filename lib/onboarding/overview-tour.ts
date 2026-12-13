import { driver, type DriveStep } from "driver.js";
import { display } from "@/app/fonts";
import {
  OVERVIEW_TOUR_STEPS,
  OVERVIEW_TOUR_WELCOME,
  tourSelector,
} from "./overview-steps";

function findVisibleTarget(target: string) {
  const element = document.querySelector<HTMLElement>(tourSelector(target));
  if (
    !element ||
    element.matches(":disabled, [aria-disabled=true]") ||
    element.closest("[hidden]") ||
    !element.getClientRects().length ||
    getComputedStyle(element).visibility === "hidden"
  )
    return;
  return element;
}

// Resolve each target at step entry. The map loads separately and the groups
// panel can disappear when an editor opens or the viewport changes size.
function buildOverviewSteps(): DriveStep[] {
  return [
    { popover: OVERVIEW_TOUR_WELCOME },
    ...OVERVIEW_TOUR_STEPS.map((step): DriveStep => ({
      get element() {
        return findVisibleTarget(step.target);
      },
      get popover() {
        const visible = findVisibleTarget(step.target);
        return {
          title: step.title,
          description: visible
            ? step.description
            : step.description +
              " (This part of the planner isn't on screen right now.)",
          side: visible ? step.side : undefined,
          align: "center" as const,
        };
      },
    })),
  ];
}

/** Imported only after a volunteer opts in. Driver renders the tour outside
 * the planner, so the entire workspace can be inert during the overview. */
export function startOverviewTour(
  workspace: HTMLElement,
  onClose: (finished: boolean) => void,
) {
  const steps = buildOverviewSteps();
  const sidebar = workspace.querySelector<HTMLElement>(
    tourSelector("groups-panel"),
  );
  const savedScroll = sidebar?.scrollTop ?? 0;
  const tour = driver({
    steps,
    animate: false,
    overlayColor: "#103c34",
    overlayOpacity: 0.56,
    showProgress: true,
    progressText: "{{current}} of {{total}}",
    nextBtnText: "Next",
    prevBtnText: "Back",
    doneBtnText: "Done",
    closeBtnLabel: "Skip tour",
    popoverClass: "planner-tour",
    allowClose: true,
    allowKeyboardControl: true,
    overlayClickBehavior: "none",
    disableActiveInteraction: true,
    allowScroll: false,
    scrollIntoView: false,
    stagePadding: 5,
    stageRadius: 12,
    popoverOffset: 16,
    // Driver's viewport check alone can't see clipping in the desktop
    // groups panel. Reveal each control in both scrolling containers.
    onHighlightStarted(element) {
      element?.scrollIntoView({
        block: window.matchMedia("(max-height: 620px)").matches
          ? "start"
          : "center",
        inline: "nearest",
        behavior: "instant",
      });
    },
    onPopoverRender(popover, { index = 0 }) {
      popover.title.classList.add(display.className);
      popover.closeButton.textContent = "Skip";
      popover.wrapper.dataset.tone =
        OVERVIEW_TOUR_STEPS[index - 1]?.tone ?? "teal";
      popover.wrapper.style.setProperty(
        "--progress",
        `${(100 * (index + 1)) / steps.length}%`,
      );
    },
    onDestroyed(_element, _step, { reason }) {
      workspace.inert = false;
      if (sidebar) sidebar.scrollTop = savedScroll;
      onClose(reason === "done");
    },
  });
  tour.drive();
  workspace.inert = true;
  return tour;
}

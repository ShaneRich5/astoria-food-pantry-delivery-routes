/**
 * Remembers whether someone finished the getting-started walkthrough.
 *
 * Kept apart from the planner's own saved state (`astoria-route-planner`) so
 * clearing one never touches the other. Bump the version when the tour
 * changes enough that people should be offered it again.
 */
export const OVERVIEW_TOUR_STORAGE_KEY = "astoria-onboarding:overview:v1";

/** True once the walkthrough was finished, false otherwise, including when
 * storage is unavailable (private browsing, blocked cookies). */
export function hasCompletedOverviewTour(): boolean {
  try {
    return window.localStorage.getItem(OVERVIEW_TOUR_STORAGE_KEY) !== null;
  } catch {
    return false;
  }
}

/** Records a finished walkthrough. Skipping or closing it early is not
 * recorded. Storage failures are ignored: replay always stays available. */
export function markOverviewTourCompleted(): void {
  try {
    window.localStorage.setItem(
      OVERVIEW_TOUR_STORAGE_KEY,
      new Date().toISOString(),
    );
  } catch {
    // Nothing to do: the tour simply isn't remembered as finished.
  }
}

/** True while a Driver.js walkthrough is on screen. Planner keyboard
 * shortcuts check this so Escape, Undo and Redo don't act behind it. */
export function isTourActive(): boolean {
  return (
    typeof document !== "undefined" &&
    document.body.classList.contains("driver-active")
  );
}

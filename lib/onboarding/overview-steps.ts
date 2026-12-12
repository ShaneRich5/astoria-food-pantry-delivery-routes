/**
 * Stable, non-mutating highlights for the optional getting-started tour.
 *
 * Each step points at a `data-tour` attribute in the planner, never at a
 * presentation class or a visible label, so restyling or rewording a control
 * doesn't break the tour. When a control changes, update its step here and
 * the matching section of the /guide page in the same PR.
 */
export type OverviewTourStep = {
  target: string;
  title: string;
  description: string;
  side?: "top" | "right" | "bottom" | "left";
};

export const OVERVIEW_TOUR_STEPS: readonly OverviewTourStep[] = [
  {
    target: "import-deliveries",
    title: "Import your deliveries",
    description:
      "Add deliveries from a CSV file here. Open More tools to download the template or to replace the whole list instead of adding to it.",
  },
  {
    target: "delivery-map",
    title: "Explore the map",
    description:
      "The pantry and every delivery appear as pins. Use Select to pick nearby stops by tapping, drawing a lasso or polygon, or dragging a box. Distance rings are straight-line guides, not street directions.",
  },
  {
    target: "create-group",
    title: "Create a group",
    description:
      "Turn the picked deliveries into a group, or create an empty one to fill later. Give it a name and choose how the volunteer travels: Walking, Bicycle or Car.",
  },
  {
    target: "delivery-groups",
    title: "Review and adjust groups",
    description:
      "Open a group to review its stops, bag count and travel mode. Use Edit pins to add or remove stops, and drag stops to change their order. Unlock a locked group before changing it.",
  },
  {
    target: "more-tools",
    title: "Find more planning tools",
    description:
      "More tools holds the CSV template, optional group suggestions, settings and test data. Suggestions only fill in unassigned deliveries and leave your groups as they are.",
    side: "top",
  },
  {
    target: "plan-actions",
    title: "Share or print routes",
    description:
      "When groups are ready, Share sends a route snapshot to a volunteer and Print prepares route sheets. Undo and Redo are here too.",
  },
  {
    target: "help-menu",
    title: "Help is always here",
    description:
      "Replay this walkthrough, read the step-by-step user guide, or copy a link to the guide for another volunteer.",
  },
];

export const OVERVIEW_TOUR_WELCOME = {
  title: "Welcome to the delivery workspace",
  description:
    "This short walkthrough points out the main tools. It only highlights things: your deliveries and groups stay exactly as they are. Use the arrow keys or the buttons to move, and Escape to leave at any time.",
};

export function tourSelector(target: string): string {
  return `[data-tour="${target}"]`;
}

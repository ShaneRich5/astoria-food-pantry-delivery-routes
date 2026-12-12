/** Stable, non-mutating highlights for the optional getting-started tour. */
export const OVERVIEW_TOUR_STEPS = [
  {
    target: "import-deliveries",
    title: "Import your deliveries",
    description:
      "Add a CSV here, or open More tools to download the template and choose whether to add or replace deliveries.",
  },
  {
    target: "delivery-map",
    title: "Explore the map",
    description:
      "See the pantry and delivery pins. The selection tools let you pick nearby stops; distance rings are planning guides.",
  },
  {
    target: "create-group",
    title: "Create a group",
    description:
      "Choose a name, color and travel mode for selected deliveries, or create an empty group to fill later.",
  },
  {
    target: "delivery-groups",
    title: "Review and adjust groups",
    description:
      "Open a group to check its stops, travel mode and bag count. Edit pins to change membership; locked groups must be unlocked first.",
  },
  {
    target: "more-tools",
    title: "Find more planning tools",
    description:
      "Open More tools for CSV templates, optional group suggestions, settings and test data. Suggestions preserve existing groups.",
  },
  {
    target: "plan-actions",
    title: "Share or print",
    description:
      "Once routes are ready, use Share to send a route snapshot or Print to prepare route sheets. Undo and Redo are here too.",
  },
] as const;

export function tourSelector(target: string): string {
  return `[data-tour="${target}"]`;
}

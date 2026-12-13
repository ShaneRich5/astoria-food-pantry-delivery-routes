/** Keep the tour and the six sections of /guide in sync. Use only
 * app-authored strings here. Driver.js renders descriptions as HTML. */
export const OVERVIEW_TOUR_STEPS = [
  {
    target: "import-deliveries",
    title: "Bring in your list",
    description:
      "Use <strong>Import</strong> to add deliveries from a CSV file. Just one new stop? Choose <strong>Add delivery</strong> instead.",
    side: "left",
    tone: "teal",
  },
  {
    target: "more-tools",
    title: "Starting with sample stops?",
    description:
      "Open <strong>More tools</strong> for the CSV template. Choose <strong>Replace with CSV</strong> only when you’re ready to clear the current deliveries and groups.",
    side: "top",
    tone: "teal",
  },
  {
    target: "delivery-map",
    title: "Pick nearby stops",
    description:
      "Use <strong>Select</strong> to tap pins one at a time, or draw a loop with <strong>Lasso</strong>. A yellow ring means a pin is picked. A number on white counts deliveries at one address.",
    side: "bottom",
    tone: "blue",
  },
  {
    target: "create-group",
    title: "Plan one volunteer’s route",
    description:
      "Check the bag count below the map, then choose <strong>Create group</strong>. Give the route a name and choose <strong>Walking</strong>, <strong>Bicycle</strong> or <strong>Car</strong>.",
    side: "left",
    tone: "purple",
  },
  {
    target: "delivery-groups",
    title: "Adjust the stops",
    description:
      "Open a group and choose <strong>Edit pins</strong>. Tap a pin to add or remove it, then choose <strong>Done</strong>. Use the arrows beside each stop to change the order.",
    side: "left",
    tone: "orange",
  },
  {
    target: "delivery-totals",
    title: "Check who still needs a route",
    description:
      "Check <strong>Not in a group</strong> for missed deliveries. Before sending routes, review each volunteer’s stops, bag count and travel time.",
    side: "bottom",
    tone: "pink",
  },
  {
    target: "plan-actions",
    title: "Send each volunteer their route",
    description:
      "Choose <strong>Share</strong> to preview one volunteer’s route, or <strong>Print</strong> for paper copies. If a route changes, send a fresh copy.",
    side: "bottom",
    tone: "green",
  },
  {
    target: "help-menu",
    title: "You’re ready to plan",
    description:
      "Open <strong>Help</strong> anytime to replay the tour, read the step-by-step guide or copy the guide link for another volunteer.",
    side: "bottom",
    tone: "teal",
  },
] as const;

export const OVERVIEW_TOUR_WELCOME = {
  title: "Welcome to the delivery planner",
  description:
    "Let’s see how to turn nearby stops into a volunteer’s route. This tour leaves your deliveries and groups untouched. Choose <strong>Next</strong> or use the arrow keys. You can skip anytime.",
};

export function tourSelector(target: string): string {
  return `[data-tour="${target}"]`;
}

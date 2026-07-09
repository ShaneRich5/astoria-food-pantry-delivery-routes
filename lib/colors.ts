const ROUTE_COLORS = [
  "#2563eb", // blue
  "#16a34a", // green
  "#dc2626", // red
  "#9333ea", // purple
  "#ea580c", // orange
  "#0891b2", // cyan
  "#ca8a04", // yellow
  "#db2777", // pink
  "#4f46e5", // indigo
  "#059669", // emerald
];

export function getRouteColor(index: number): string {
  return ROUTE_COLORS[index % ROUTE_COLORS.length];
}

export const PANTRY_COLOR = "#1f2937";
export const UNASSIGNED_COLOR = "#000000";

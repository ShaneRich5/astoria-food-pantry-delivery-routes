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

export const ROUTE_COLOR_COUNT = ROUTE_COLORS.length;

export function getRouteColor(index: number): string {
  return ROUTE_COLORS[index % ROUTE_COLORS.length];
}

// Kept visually distinct from every ROUTE_COLORS entry and from each other,
// so the pantry, an unassigned pin, and the radius circles are never
// mistaken for a route (or for each other).
export const PANTRY_COLOR = "#1f2937";
export const UNASSIGNED_COLOR = "#9ca3af";
export const WALK_RADIUS_COLOR = "#374151";
export const BIKE_RADIUS_COLOR = "#6b7280";
export const DRIVE_RADIUS_COLOR = "#78716c";

import {
  BIKE_RADIUS_COLOR,
  DRIVE_RADIUS_COLOR,
  WALK_RADIUS_COLOR,
} from "./colors";
import type { Settings } from "./types";

export type RadiusGuideId = "walk" | "bike" | "drive";

export interface RadiusGuide {
  id: RadiusGuideId;
  label: string;
  /** What the ring means, in plain words. */
  hint: string;
  color: string;
  /** SVG dash pattern; undefined is a solid line. */
  dashArray?: string;
  showKey: "showWalkRadius" | "showBikeRadius" | "showDriveRadius";
  milesKey: "walkRadiusMiles" | "bikeRadiusMiles" | "driveRadiusMiles";
  /** The suggested distance, shown beside the ring's own. */
  recommendedMiles?: number;
}

export const RADIUS_GUIDES: RadiusGuide[] = [
  {
    id: "walk",
    label: "Walking",
    hint: "about a 10-minute walk per half mile",
    color: WALK_RADIUS_COLOR,
    showKey: "showWalkRadius",
    milesKey: "walkRadiusMiles",
    recommendedMiles: 0.5,
  },
  {
    id: "bike",
    label: "Bicycle",
    hint: "comfortable for a bike",
    color: BIKE_RADIUS_COLOR,
    dashArray: "8 6",
    showKey: "showBikeRadius",
    milesKey: "bikeRadiusMiles",
    recommendedMiles: 2,
  },
  {
    id: "drive",
    label: "Driving",
    hint: "a short drive",
    color: DRIVE_RADIUS_COLOR,
    dashArray: "2 6",
    showKey: "showDriveRadius",
    milesKey: "driveRadiusMiles",
  },
];

export const MIN_RADIUS_MILES = 0.1;
export const MAX_RADIUS_MILES = 20;
export const RADIUS_STEP_MILES = 0.25;

/** A typed-in distance kept to something drawable, to two decimals. */
export function clampRadiusMiles(miles: number): number {
  if (!Number.isFinite(miles)) return MIN_RADIUS_MILES;
  const clamped = Math.min(MAX_RADIUS_MILES, Math.max(MIN_RADIUS_MILES, miles));
  return Math.round(clamped * 100) / 100;
}

/** Where an organizer starts a ring that has no distance yet. */
export const FIRST_RADIUS_MILES = 1;

/** The rings to draw: switched on and with a distance to draw at. */
export function shownGuides(
  settings: Settings,
): (RadiusGuide & { miles: number })[] {
  return RADIUS_GUIDES.flatMap((guide) => {
    const miles = settings[guide.milesKey];
    return settings[guide.showKey] && miles !== undefined
      ? [{ ...guide, miles }]
      : [];
  });
}

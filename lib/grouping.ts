import type { DeliveryWithMeta } from "./types";

/** Split items into fixed-size groups. */
export function groupBySize<T>(items: T[], groupSize: number): T[][] {
  if (groupSize <= 0 || items.length === 0) return [];

  const groups: T[][] = [];
  for (let i = 0; i < items.length; i += groupSize) {
    groups.push(items.slice(i, i + groupSize));
  }
  return groups;
}

/**
 * Split walking deliveries into groups of roughly 3–5 stops.
 * Targets 4 per group and merges a trailing pair into the previous group.
 */
export function groupWalking(
  deliveries: DeliveryWithMeta[],
): DeliveryWithMeta[][] {
  if (deliveries.length === 0) return [];

  const targetSize = 4;
  const groups: DeliveryWithMeta[][] = [];
  let i = 0;

  while (i < deliveries.length) {
    const remaining = deliveries.length - i;

    if (remaining <= 5) {
      groups.push(deliveries.slice(i));
      break;
    }

    groups.push(deliveries.slice(i, i + targetSize));
    i += targetSize;
  }

  // Merge a trailing group of 1–2 into the previous group when possible.
  if (groups.length >= 2) {
    const last = groups[groups.length - 1];
    if (last.length < 3) {
      const prev = groups[groups.length - 2];
      if (prev.length + last.length <= 5) {
        groups[groups.length - 2] = [...prev, ...last];
        groups.pop();
      }
    }
  }

  return groups;
}

/** Bike routes carry at most 2 bags. */
export const BIKE_MAX_STOPS = 2;

/** Bike routes hold at most 2 stops. */
export function groupBiking(
  deliveries: DeliveryWithMeta[],
): DeliveryWithMeta[][] {
  return groupBySize(deliveries, BIKE_MAX_STOPS);
}

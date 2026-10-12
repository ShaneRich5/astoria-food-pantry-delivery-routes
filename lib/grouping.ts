import { haversineMiles } from "./distance";
import type { DeliveryWithMeta } from "./types";

type Point = { latitude: number; longitude: number };

function centroid(points: Point[]): Point {
  const latitude =
    points.reduce((sum, p) => sum + p.latitude, 0) / points.length;
  const longitude =
    points.reduce((sum, p) => sum + p.longitude, 0) / points.length;
  return { latitude, longitude };
}

/** Index of whichever item is closest to `point`. */
function nearestToPointIndex<T extends Point>(
  point: Point,
  items: T[],
): number {
  let bestIndex = 0;
  let bestDistance = Infinity;
  for (let i = 0; i < items.length; i++) {
    const distance = haversineMiles(point, items[i]);
    if (distance < bestDistance) {
      bestDistance = distance;
      bestIndex = i;
    }
  }
  return bestIndex;
}

/**
 * Index of whichever item has the largest distance to its own nearest
 * neighbor within `items` — i.e. the most isolated point. With one item
 * left there's nothing to compare against, so it's trivially "most
 * isolated" and gets index 0.
 */
function mostIsolatedIndex(items: Point[]): number {
  let worstIndex = 0;
  let worstNearestDistance = -Infinity;

  for (let i = 0; i < items.length; i++) {
    let nearest = Infinity;
    for (let j = 0; j < items.length; j++) {
      if (i === j) continue;
      nearest = Math.min(nearest, haversineMiles(items[i], items[j]));
    }
    if (nearest > worstNearestDistance) {
      worstNearestDistance = nearest;
      worstIndex = i;
    }
  }

  return worstIndex;
}

/** Largest distance between any two points (0 for fewer than two). */
function diameter(points: Point[]): number {
  let max = 0;
  for (let i = 0; i < points.length; i++) {
    for (let j = i + 1; j < points.length; j++) {
      max = Math.max(max, haversineMiles(points[i], points[j]));
    }
  }
  return max;
}

// A group with only one point has zero spread; give it credit for a
// modest, comfortably-walkable radius rather than rejecting almost any
// addition outright.
const MIN_COMPARISON_DIAMETER_MILES = 0.5;
// Don't let one more point (or a merged-in leftover group) more than
// double how spread out a group becomes — past that, a solo trip serves
// the outlier better than stretching everyone else's route to fit it.
const MAX_DIAMETER_GROWTH_FACTOR = 2;

/** Would adding `additions` to `cluster` keep its footprint reasonably tight? */
function fitsWell(cluster: Point[], additions: Point[]): boolean {
  const currentDiameter = Math.max(
    diameter(cluster),
    MIN_COMPARISON_DIAMETER_MILES,
  );
  const nextDiameter = diameter([...cluster, ...additions]);
  return nextDiameter <= currentDiameter * MAX_DIAMETER_GROWTH_FACTOR;
}

/**
 * Group points into compact clusters by mutual proximity — not by angle
 * from the pantry — so a stop that's far from everything ends up alone
 * instead of stitched into a crossing route, and a stop that's actually
 * close to a cluster joins it instead of forming its own group nearby.
 *
 * Seeds each cluster with whichever remaining point is currently most
 * isolated (its nearest neighbor is farthest away), so the hardest points
 * to place get first pick of their own nearby company. Grows each cluster
 * by repeatedly adding whichever remaining point is nearest to the
 * cluster's centroid, up to `targetSize` — but stops early if even the
 * nearest remaining point would badly stretch the cluster's footprint,
 * rather than conscripting a distant point just to hit the target size.
 */
function buildClusters<T extends Point>(items: T[], targetSize: number): T[][] {
  const remaining = [...items];
  const clusters: T[][] = [];

  while (remaining.length > 0) {
    const seedIndex = mostIsolatedIndex(remaining);
    const cluster = remaining.splice(seedIndex, 1);

    while (cluster.length < targetSize && remaining.length > 0) {
      const nextIndex = nearestToPointIndex(centroid(cluster), remaining);
      if (!fitsWell(cluster, [remaining[nextIndex]])) break;
      cluster.push(...remaining.splice(nextIndex, 1));
    }

    clusters.push(cluster);
  }

  return clusters;
}

/**
 * Merge clusters smaller than `minSize` into whichever neighboring cluster
 * keeps the combined group tightest, as long as the merge doesn't exceed
 * `maxSize` and doesn't badly stretch out that group's existing footprint.
 * A small cluster with no such neighbor (every merge would bust the cap or
 * blow up the spread — it's genuinely far from everything else) is left
 * standalone.
 */
function mergeSmallClusters<T extends Point>(
  clusters: T[][],
  minSize: number,
  maxSize: number,
): T[][] {
  const result = [...clusters];

  for (let i = result.length - 1; i >= 0; i--) {
    if (result[i].length >= minSize) continue;

    let bestIndex = -1;
    let bestMergedDiameter = Infinity;
    for (let j = 0; j < result.length; j++) {
      if (j === i || result[j].length + result[i].length > maxSize) continue;
      if (!fitsWell(result[j], result[i])) continue;

      const mergedDiameter = diameter([...result[j], ...result[i]]);
      if (mergedDiameter < bestMergedDiameter) {
        bestMergedDiameter = mergedDiameter;
        bestIndex = j;
      }
    }

    if (bestIndex !== -1) {
      result[bestIndex] = [...result[bestIndex], ...result[i]];
      result.splice(i, 1);
    }
  }

  return result;
}

/**
 * Split walking deliveries into groups of roughly 3–5 stops, clustered by
 * proximity. Targets 4 per group; a leftover group smaller than 3 merges
 * into whichever group is nearest, if that keeps it at 5 or under.
 */
export function groupWalking(
  deliveries: DeliveryWithMeta[],
): DeliveryWithMeta[][] {
  if (deliveries.length === 0) return [];

  const clusters = buildClusters(deliveries, 4);
  return mergeSmallClusters(clusters, 3, 5);
}

/** Bike routes carry at most 2 bags. */
export const BIKE_MAX_STOPS = 2;

/** Pair up biking deliveries by proximity. Bike routes hold at most 2 stops. */
export function groupBiking(
  deliveries: DeliveryWithMeta[],
): DeliveryWithMeta[][] {
  if (deliveries.length === 0) return [];

  return buildClusters(deliveries, BIKE_MAX_STOPS);
}

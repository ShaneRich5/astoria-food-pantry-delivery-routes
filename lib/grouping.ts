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

// Deliveries this close together are at the same building, so they always
// share a route (as long as they fit) instead of sending two people to one
// door.
const SAME_LOCATION_MILES = 0.01;
// A walking group may take a 5th stop when the whole group stays this tight,
// e.g. several apartments on one block.
const COMPACT_GROUP_MILES = 0.25;
// No walking group gets wider than this across. The pantry's own
// hand-drawn walking routes stay under it.
const WALK_MAX_SPREAD_MILES = 0.45;

/**
 * Bundle items at the same location into one unit, split into chunks of at
 * most `maxSize` (a building with 3 deliveries can't fit on one bike).
 */
function groupByLocation<T extends Point>(items: T[], maxSize: number): T[][] {
  const units: T[][] = [];
  for (const item of items) {
    const unit = units.find(
      (u) =>
        u.length < maxSize && haversineMiles(u[0], item) <= SAME_LOCATION_MILES,
    );
    if (unit) unit.push(item);
    else units.push([item]);
  }
  return units;
}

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
 * Remove and return full groups of `size` stops that all sit within
 * COMPACT_GROUP_MILES, tightest first, e.g. five apartments on one block.
 * Done before general clustering, which grows from the centroid and can
 * fill a block's last slot from the next block over, stranding the block's
 * own last stop.
 */
function takeCompactBlocks<T extends Point>(units: T[][], size: number): T[][] {
  const blocks: T[][] = [];

  while (true) {
    let best: T[][] | null = null;
    let bestDiameter = Infinity;
    for (const unit of units) {
      // The units nearest this one, until the block is full.
      const block: T[][] = [];
      let count = 0;
      const byDistance = [...units].sort(
        (a, b) => haversineMiles(unit[0], a[0]) - haversineMiles(unit[0], b[0]),
      );
      for (const candidate of byDistance) {
        if (count + candidate.length > size) continue;
        block.push(candidate);
        count += candidate.length;
        if (count === size) break;
      }
      if (count < size) continue;
      const blockDiameter = diameter(block.flat());
      if (
        blockDiameter <= COMPACT_GROUP_MILES &&
        blockDiameter < bestDiameter
      ) {
        best = block;
        bestDiameter = blockDiameter;
      }
    }
    if (!best) return blocks;

    for (const unit of best) units.splice(units.indexOf(unit), 1);
    blocks.push(best.flat());
  }
}

/**
 * Group points into compact clusters by mutual proximity — not by angle
 * from the pantry — so a stop that's far from everything ends up alone
 * instead of stitched into a crossing route, and a stop that's actually
 * close to a cluster joins it instead of forming its own group nearby.
 *
 * Works on locations, not single items: everything at one address moves
 * together (see groupByLocation).
 *
 * Seeds each cluster with whichever remaining location is currently most
 * isolated (its nearest neighbor is farthest away), so the hardest points
 * to place get first pick of their own nearby company. Grows each cluster
 * by repeatedly adding whichever remaining location is nearest to the
 * cluster's centroid, up to `targetSize` stops — or up to `maxSize` while
 * the cluster stays within COMPACT_GROUP_MILES — and never past
 * `maxDiameter` across. Stops early if even the nearest remaining location
 * would badly stretch the cluster's footprint, rather than conscripting a
 * distant point just to hit the target size.
 */
function buildClusters<T extends Point>(
  items: T[],
  targetSize: number,
  maxSize = targetSize,
  maxDiameter = Infinity,
): T[][] {
  const remaining = groupByLocation(items, maxSize);
  const clusters =
    maxSize > targetSize ? takeCompactBlocks(remaining, maxSize) : [];

  while (remaining.length > 0) {
    const seedIndex = mostIsolatedIndex(remaining.map((u) => u[0]));
    const cluster = remaining.splice(seedIndex, 1)[0];

    while (true) {
      // Skip locations with too many deliveries to fit, so a full building
      // nearby doesn't stop the cluster from growing.
      const room = maxSize - cluster.length;
      const candidates = remaining.filter((u) => u.length <= room);
      if (candidates.length === 0) break;
      const next =
        candidates[
          nearestToPointIndex(
            centroid(cluster),
            candidates.map((u) => u[0]),
          )
        ];
      const size = cluster.length + next.length;
      const nextDiameter = diameter([...cluster, ...next]);
      const fits =
        nextDiameter <= maxDiameter &&
        (size <= targetSize
          ? fitsWell(cluster, next)
          : size <= maxSize && nextDiameter <= COMPACT_GROUP_MILES);
      if (!fits) break;
      cluster.push(...remaining.splice(remaining.indexOf(next), 1)[0]);
    }

    clusters.push(cluster);
  }

  return clusters;
}

/**
 * Merge clusters smaller than `minSize` into whichever neighboring cluster
 * keeps the combined group tightest, as long as `allowed` accepts the
 * merged group and it doesn't badly stretch out that group's existing
 * footprint.
 * A small cluster with no such neighbor (every merge would bust the cap or
 * blow up the spread — it's genuinely far from everything else) is left
 * standalone.
 */
function mergeSmallClusters<T extends Point>(
  clusters: T[][],
  minSize: number,
  allowed: (merged: T[]) => boolean,
): T[][] {
  const result = [...clusters];

  for (let i = result.length - 1; i >= 0; i--) {
    if (result[i].length >= minSize) continue;

    let bestIndex = -1;
    let bestMergedDiameter = Infinity;
    for (let j = 0; j < result.length; j++) {
      if (j === i) continue;
      const merged = [...result[j], ...result[i]];
      if (!allowed(merged) || !fitsWell(result[j], result[i])) continue;

      const mergedDiameter = diameter(merged);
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
 * proximity and never more than WALK_MAX_SPREAD_MILES across. Targets 4 per
 * group, or 5 when they're all close together; a leftover group smaller
 * than 3 merges into whichever group is nearest, within the same limits.
 *
 * `flexible` deliveries (near the walk radius, where walking or biking
 * could both make sense) are added afterwards, nearest to the pantry first,
 * each to the group it keeps tightest, within the same limits. The ones no
 * group takes are returned as
 * `declined`, to ride instead.
 */
export function groupWalking(
  deliveries: DeliveryWithMeta[],
  flexible: DeliveryWithMeta[] = [],
): { groups: DeliveryWithMeta[][]; declined: DeliveryWithMeta[] } {
  const clusters = buildClusters(deliveries, 4, 5, WALK_MAX_SPREAD_MILES);
  const declined: DeliveryWithMeta[] = [];
  // Up to 4 stops, or 5 when they're all close together; never wider than
  // WALK_MAX_SPREAD_MILES.
  const isWalkable = (group: DeliveryWithMeta[]) => {
    const across = diameter(group);
    return (
      across <= WALK_MAX_SPREAD_MILES &&
      (group.length <= 4 ||
        (group.length <= 5 && across <= COMPACT_GROUP_MILES))
    );
  };

  const flexibleUnits = groupByLocation(
    [...flexible].sort((a, b) => a.distanceMiles - b.distanceMiles),
    5,
  );
  for (const unit of flexibleUnits) {
    let bestIndex = -1;
    let bestDiameter = Infinity;
    for (let i = 0; i < clusters.length; i++) {
      const merged = [...clusters[i], ...unit];
      if (!isWalkable(merged)) continue;
      const mergedDiameter = diameter(merged);
      if (mergedDiameter < bestDiameter) {
        bestDiameter = mergedDiameter;
        bestIndex = i;
      }
    }
    if (bestIndex === -1) declined.push(...unit);
    else clusters[bestIndex].push(...unit);
  }

  return {
    groups: mergeSmallClusters(clusters, 3, isWalkable),
    declined,
  };
}

/** Bike routes carry at most 2 bags. */
export const BIKE_MAX_STOPS = 2;

// Two bike stops farther apart than this ride separately (the same limit
// the old growth rule worked out to for a pair).
const BIKE_PAIR_MAX_MILES = 1;

/**
 * Pair up biking deliveries by proximity. Bike routes hold at most 2 stops,
 * so deliveries at one address ride together. The rest pair up most
 * constrained first: the stop with the fewest partners in range takes its
 * nearest one, so a stop with only one possible partner isn't left riding
 * alone because someone else took it.
 */
export function groupBiking(
  deliveries: DeliveryWithMeta[],
): DeliveryWithMeta[][] {
  const units = groupByLocation(deliveries, BIKE_MAX_STOPS);
  const groups = units.filter((u) => u.length === BIKE_MAX_STOPS);
  const left = units.filter((u) => u.length < BIKE_MAX_STOPS).map((u) => u[0]);

  const partners = (d: DeliveryWithMeta) =>
    left.filter(
      (other) => other !== d && haversineMiles(d, other) <= BIKE_PAIR_MAX_MILES,
    );

  while (left.length > 0) {
    let next = left[0];
    let nextPartners = partners(next);
    for (const d of left.slice(1)) {
      const options = partners(d);
      if (options.length < nextPartners.length) {
        next = d;
        nextPartners = options;
      }
    }
    left.splice(left.indexOf(next), 1);

    if (nextPartners.length === 0) {
      groups.push([next]);
      continue;
    }
    const partner = nextPartners[nearestToPointIndex(next, nextPartners)];
    left.splice(left.indexOf(partner), 1);
    groups.push([next, partner]);
  }

  return groups;
}

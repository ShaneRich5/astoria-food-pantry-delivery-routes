/**
 * A unique id, distinct even across calls made in the same millisecond
 * (two clicks of "Add random deliveries" in quick succession, for
 * instance — `Date.now()` alone isn't fine-grained enough for that).
 */
export function uniqueId(prefix: string): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

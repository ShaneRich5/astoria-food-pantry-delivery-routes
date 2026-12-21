import type { GeocodeResult } from "./geoapify";

export type LookupOutcome = GeocodeResult | { status: "error"; error: string };

/**
 * Client-side call to /api/geocode. The address goes in a POST body, not the
 * URL: URLs end up in hosting request logs and browser history, and a
 * recipient's address shouldn't.
 */
export async function lookupAddress(address: string): Promise<LookupOutcome> {
  try {
    const response = await fetch("/api/geocode", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ address }),
    });
    const body = (await response.json().catch(() => null)) as
      (GeocodeResult & { error?: string }) | null;
    if (!response.ok || !body) {
      return {
        status: "error",
        error: body?.error ?? `The lookup failed (${response.status}).`,
      };
    }
    return body;
  } catch {
    return { status: "error", error: "Couldn't reach the server." };
  }
}

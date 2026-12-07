import { test as base } from "@playwright/test";

export { expect, type Dialog, type Page } from "@playwright/test";

/**
 * Every e2e test runs against the same fictional sample data and the same
 * "no API keys" server behaviour, whatever the machine has set up.
 *
 * Without this, a developer machine with the gitignored
 * data/deliveries.local.json loads those deliveries instead of the sample
 * set (and discards seeded plans saved against the sample set), and one
 * with ORS_API_KEY / GEOAPIFY_API_KEY in .env makes real, slow and
 * changeable calls for directions, address lookups and static maps.
 *
 * Tests that need a particular API answer still call `page.route` for it:
 * routes added later take precedence over these defaults.
 */
export const test = base.extend<{ isolateFromLocalSetup: void }>({
  isolateFromLocalSetup: [
    async ({ context }, use) => {
      // Never run automated map pans/zooms against donation-funded tiles.
      await context.route(/tile\.openstreetmap\.org/, (route) =>
        route.fulfill({
          contentType: "image/png",
          body: Buffer.from(
            "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR42mP4+fMnAAXcAuxiXcUMAAAAAElFTkSuQmCC",
            "base64",
          ),
        }),
      );
      // As when the file doesn't exist: the planner uses its sample data.
      await context.route("**/api/local-deliveries", (route) =>
        route.fulfill({ status: 204 }),
      );
      // As when the keys aren't set.
      await context.route("**/api/route-geometry", (route) =>
        route.fulfill({
          status: 502,
          json: { error: "ORS_API_KEY is not configured" },
        }),
      );
      await context.route("**/api/geocode?*", (route) =>
        route.fulfill({
          status: 503,
          json: { error: "Address lookup isn't set up (GEOAPIFY_API_KEY)." },
        }),
      );
      await context.route("**/api/static-map", (route) =>
        route.fulfill({
          status: 503,
          json: { error: "GEOAPIFY_API_KEY is not configured" },
        }),
      );
      await use();
    },
    { auto: true },
  ],
});

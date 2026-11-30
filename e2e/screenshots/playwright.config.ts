import { defineConfig, devices } from "@playwright/test";

/**
 * Before/after screenshots for the redesign review (#50). Not part of the
 * normal e2e run (`npm run test:e2e` only picks up *.spec.ts); it needs two
 * servers, so see docs/redesign-review/README.md for how to start them.
 *
 *   npx playwright test -c e2e/screenshots/playwright.config.ts
 *
 * BEFORE_URL (default http://localhost:3001): the old design, from the
 *   backup/pre-map-first-redesign branch checked out in a git worktree.
 * AFTER_URL (default http://localhost:3000): this branch.
 */
export default defineConfig({
  testDir: ".",
  testMatch: "*.screenshots.ts",
  fullyParallel: true,
  reporter: "list",
  timeout: 120_000,
  use: { trace: "off" },
  projects: [
    {
      name: "desktop",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1440, height: 900 },
        deviceScaleFactor: 1,
      },
    },
    {
      name: "mobile",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 2,
        isMobile: true,
        hasTouch: true,
      },
    },
  ],
});

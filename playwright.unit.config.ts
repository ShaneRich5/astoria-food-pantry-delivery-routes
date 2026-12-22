import { defineConfig } from "@playwright/test";

/**
 * Unit tests for server code (API route handlers and their helpers). They
 * call functions directly: no browser, no dev server, no network.
 * Run with `npm run test:unit`.
 */
export default defineConfig({
  testDir: ".",
  testMatch: ["lib/**/*.test.ts", "app/**/*.test.ts"],
  testIgnore: ["node_modules/**", ".next/**"],
  fullyParallel: true,
  reporter: process.env.CI ? "github" : "list",
});

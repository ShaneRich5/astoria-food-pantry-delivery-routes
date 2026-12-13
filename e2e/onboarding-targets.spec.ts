import { expect, test } from "./fixtures/test";
import {
  OVERVIEW_TOUR_STEPS,
  tourSelector,
} from "../lib/onboarding/overview-steps";

test("overview tour targets exist on desktop and mobile", async ({ page }) => {
  for (const viewport of [
    { width: 1280, height: 900 },
    { width: 375, height: 812 },
  ]) {
    await page.setViewportSize(viewport);
    await page.goto("/");
    for (const { target } of OVERVIEW_TOUR_STEPS) {
      const element = page.locator(tourSelector(target));
      await expect(element).toHaveCount(1);
      await expect(element).toBeVisible();
    }
  }
});

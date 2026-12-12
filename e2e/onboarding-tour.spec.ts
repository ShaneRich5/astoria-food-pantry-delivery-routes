import { expect, test, type Page } from "./fixtures/test";
import { fakeDelivery, seedPlan, THREE_GROUPS } from "./fixtures/route-plan";
import { OVERVIEW_TOUR_STEPS } from "../lib/onboarding/overview-steps";
import { OVERVIEW_TOUR_STORAGE_KEY } from "../lib/onboarding/tour-progress";

const PLAN_KEY = "astoria-route-planner";
// The welcome popover, then one step per target.
const TOTAL_STEPS = OVERVIEW_TOUR_STEPS.length + 1;

const popover = (page: Page) => page.locator(".driver-popover");
const popoverTitle = (page: Page) => page.locator(".driver-popover-title");

async function openHelp(page: Page) {
  await page.getByRole("button", { name: "Help" }).click();
  await expect(
    page.getByRole("menu", { name: "Help and getting started" }),
  ).toBeVisible();
}

async function startTour(page: Page) {
  await openHelp(page);
  await page.getByRole("menuitem", { name: /walkthrough/ }).click();
  await expectWelcome(page);
}

/** The welcome popover is up and has settled: Driver.js ignores arrow keys
 * while a step is still fading in. */
async function expectWelcome(page: Page) {
  await expect(popoverTitle(page)).toHaveText(
    "Welcome to the delivery workspace",
  );
  await expect(page.locator(".driver-popover-next-btn")).toBeFocused();
}

/** Presses an arrow key until the tour moves: Driver.js ignores keys for a
 * moment while a step fades in. */
async function pressUntilTitle(page: Page, key: string, title: string) {
  await expect(async () => {
    await page.keyboard.press(key);
    await expect(popoverTitle(page)).toHaveText(title, { timeout: 1000 });
  }).toPass();
}

async function nextStep(page: Page) {
  await page.locator(".driver-popover-next-btn").click();
}

async function tourCompletion(page: Page) {
  return page.evaluate(
    (key) => window.localStorage.getItem(key),
    OVERVIEW_TOUR_STORAGE_KEY,
  );
}

async function savedPlan(page: Page) {
  return page.evaluate((key) => window.localStorage.getItem(key), PLAN_KEY);
}

async function expectTourClosed(page: Page) {
  await expect(popover(page)).toHaveCount(0);
  await expect(page.locator("body")).not.toHaveClass(/driver-active/);
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Help" })).toBeVisible();
});

test("the walkthrough only starts when asked for", async ({ page }) => {
  await page.waitForTimeout(500);
  await expect(popover(page)).toHaveCount(0);
  expect(await tourCompletion(page)).toBeNull();
});

test("next, back and finish walk every step and remember completion", async ({
  page,
}) => {
  await startTour(page);
  await expect(page.locator(".driver-popover-progress-text")).toHaveText(
    `1 of ${TOTAL_STEPS}`,
  );

  await nextStep(page);
  await expect(popoverTitle(page)).toHaveText(OVERVIEW_TOUR_STEPS[0].title);
  await page.locator(".driver-popover-prev-btn").click();
  await expect(popoverTitle(page)).toHaveText(
    "Welcome to the delivery workspace",
  );

  for (const step of OVERVIEW_TOUR_STEPS) {
    await nextStep(page);
    await expect(popoverTitle(page)).toHaveText(step.title);
    // Each step points at its control, which is on screen.
    await expect(
      page.locator(`[data-tour="${step.target}"].driver-active-element`),
    ).toBeVisible();
  }
  await expect(page.locator(".driver-popover-next-btn")).toHaveText("Done");
  await nextStep(page);

  await expectTourClosed(page);
  expect(await tourCompletion(page)).not.toBeNull();
  // Focus goes back to where the tour was started from.
  await expect(page.getByRole("button", { name: "Help" })).toBeFocused();

  await openHelp(page);
  await expect(
    page.getByRole("menuitem", { name: "Replay walkthrough" }),
  ).toBeVisible();
});

test("skipping is not recorded as finishing, and replay starts over", async ({
  page,
}) => {
  await startTour(page);
  await nextStep(page);
  await nextStep(page);
  await page.getByRole("button", { name: "Skip walkthrough" }).click();
  await expectTourClosed(page);
  expect(await tourCompletion(page)).toBeNull();

  await startTour(page);
  await expect(page.locator(".driver-popover-progress-text")).toHaveText(
    `1 of ${TOTAL_STEPS}`,
  );
  await page.keyboard.press("Escape");
  await expectTourClosed(page);
  expect(await tourCompletion(page)).toBeNull();

  // A finished tour can still be replayed.
  await page.evaluate(
    (key) => window.localStorage.setItem(key, "2026-01-01T00:00:00.000Z"),
    OVERVIEW_TOUR_STORAGE_KEY,
  );
  await page.reload();
  await openHelp(page);
  await page.getByRole("menuitem", { name: "Replay walkthrough" }).click();
  await expect(popoverTitle(page)).toHaveText(
    "Welcome to the delivery workspace",
  );
});

test("the menu and the tour work from the keyboard", async ({ page }) => {
  const help = page.getByRole("button", { name: "Help" });
  await help.focus();
  await page.keyboard.press("Enter");
  const first = page.getByRole("menuitem", { name: "Take the walkthrough" });
  await expect(first).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(
    page.getByRole("menuitem", { name: "Read the user guide" }),
  ).toBeFocused();
  await page.keyboard.press("End");
  await expect(
    page.getByRole("menuitem", { name: "Copy guide link" }),
  ).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toHaveCount(0);
  await expect(help).toBeFocused();

  await page.keyboard.press("ArrowDown");
  await expect(first).toBeFocused();
  await page.keyboard.press("Enter");
  await expectWelcome(page);

  await pressUntilTitle(page, "ArrowRight", OVERVIEW_TOUR_STEPS[0].title);
  await pressUntilTitle(page, "ArrowLeft", "Welcome to the delivery workspace");
  await page.keyboard.press("Escape");
  await expectTourClosed(page);
  await expect(help).toBeFocused();
});

test("the tour leaves an existing plan exactly as it was", async ({ page }) => {
  const loose = fakeDelivery(8);
  await seedPlan(page, {
    ...THREE_GROUPS,
    deliveries: [...THREE_GROUPS.deliveries, loose],
    unassigned: [loose],
  });
  await page.reload();
  await expect(page.locator("[data-route-id]").first()).toBeVisible();
  // Pick a delivery so we can tell Escape didn't drop the selection.
  await page.getByRole("checkbox", { name: /Test Person 8/ }).check();
  await expect(page.getByText(/^1 delivery picked/)).toBeVisible();
  const before = await savedPlan(page);
  expect(before).not.toBeNull();

  let fileChooserOpened = false;
  page.on("filechooser", () => {
    fileChooserOpened = true;
  });
  await startTour(page);
  // Planner shortcuts are ignored while the tour is open.
  await page.keyboard.press("ControlOrMeta+z");

  // The highlighted controls can't be used from inside the tour.
  for (const target of ["import-deliveries", "create-group"]) {
    while (
      (await page
        .locator(`[data-tour="${target}"].driver-active-element`)
        .count()) === 0
    ) {
      await nextStep(page);
    }
    const box = await page.locator(`[data-tour="${target}"]`).boundingBox();
    expect(box).not.toBeNull();
    await page.mouse.click(box!.x + box!.width / 2, box!.y + box!.height / 2);
  }
  await page.waitForTimeout(300);
  // The tour's own popover is a dialog; nothing else may have opened.
  await expect(
    page.locator("[role='dialog']:not(.driver-popover)"),
  ).toHaveCount(0);
  expect(fileChooserOpened).toBe(false);

  await page.keyboard.press("Escape");
  await expectTourClosed(page);
  await expect(page.getByText(/^1 delivery picked/)).toBeVisible();
  expect(await savedPlan(page)).toBe(before);
});

test("a step whose control is missing still shows, without a highlight", async ({
  page,
}) => {
  await page.evaluate(() =>
    document.querySelector('[data-tour="more-tools"]')?.remove(),
  );
  await startTour(page);
  const index = OVERVIEW_TOUR_STEPS.findIndex((s) => s.target === "more-tools");
  for (let i = 0; i <= index; i++) await nextStep(page);
  await expect(popoverTitle(page)).toHaveText(OVERVIEW_TOUR_STEPS[index].title);
  await expect(page.locator(".driver-popover-description")).toContainText(
    "isn't on screen right now",
  );
  await nextStep(page);
  await expect(popoverTitle(page)).toHaveText(
    OVERVIEW_TOUR_STEPS[index + 1].title,
  );
});

test("on a phone every step fits on screen", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.reload();
  await startTour(page);
  for (let i = 0; i < TOTAL_STEPS; i++) {
    const box = await popover(page).boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(375);
    expect(box!.y).toBeGreaterThanOrEqual(0);
    expect(box!.y + box!.height).toBeLessThanOrEqual(812);
    const progress = page.locator(".driver-popover-progress-text");
    await expect(progress).toHaveText(`${i + 1} of ${TOTAL_STEPS}`);
    await nextStep(page);
  }
  await expectTourClosed(page);
  expect(await tourCompletion(page)).not.toBeNull();
});

test("leaving the planner mid-tour takes the tour with it", async ({
  page,
}) => {
  await page.goto("/guide");
  await page.getByRole("link", { name: "Open delivery planner" }).click();
  await startTour(page);
  await nextStep(page);
  // Browser Back, without a page load: the planner unmounts.
  await page.goBack();
  await expect(
    page.getByRole("heading", { name: "Plan neighborhood food deliveries" }),
  ).toBeVisible();
  await expectTourClosed(page);
  await expect(page.locator(".driver-overlay")).toHaveCount(0);
});

test("the menu links to the public guide and copies its link", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  // A Sheet link in the planner's URL must never end up in the copied link.
  await page.goto("/?sheet=private-sheet-id");
  await openHelp(page);
  await page.getByRole("menuitem", { name: "Copy guide link" }).click();
  await expect(page.getByTestId("help-status")).toHaveText(
    "Guide link copied.",
  );
  const origin = new URL(page.url()).origin;
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    `${origin}/guide`,
  );

  await openHelp(page);
  await page.getByRole("menuitem", { name: "Read the user guide" }).click();
  await expect(page).toHaveURL(/\/guide$/);
});

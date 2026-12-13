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
  await page.getByRole("menuitem", { name: /tour/ }).click();
  await expectWelcome(page);
}

async function expectWelcome(page: Page) {
  await expect(popoverTitle(page)).toHaveText(
    "Welcome to the delivery planner",
  );
  await expect(page.locator(".driver-popover-next-btn")).toBeFocused();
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
  await expect(page.locator('[data-tour="delivery-map"]')).toBeVisible();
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
    "Welcome to the delivery planner",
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
    page.getByRole("menuitem", { name: "Replay tour" }),
  ).toBeVisible();
});

test("skipping is not recorded as finishing, and replay starts over", async ({
  page,
}) => {
  await startTour(page);
  await nextStep(page);
  await nextStep(page);
  await page.getByRole("button", { name: "Skip tour" }).click();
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
  await page.getByRole("menuitem", { name: "Replay tour" }).click();
  await expect(popoverTitle(page)).toHaveText(
    "Welcome to the delivery planner",
  );
});

test("the menu and the tour work from the keyboard", async ({ page }) => {
  const help = page.getByRole("button", { name: "Help" });
  await help.focus();
  await page.keyboard.press("Enter");
  const first = page.getByRole("menuitem", { name: "Take a tour" });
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

  await page.keyboard.press("ArrowRight");
  await expect(popoverTitle(page)).toHaveText(OVERVIEW_TOUR_STEPS[0].title);
  await page.keyboard.press("ArrowLeft");
  await expectWelcome(page);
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
  for (const { target } of OVERVIEW_TOUR_STEPS) {
    await nextStep(page);
    if (!["import-deliveries", "create-group"].includes(target)) continue;
    await expect(
      page.locator(`[data-tour="${target}"].driver-active-element`),
    ).toBeInViewport();
    const box = await page.locator(`[data-tour="${target}"]`).boundingBox();
    expect(box).not.toBeNull();
    await page.mouse.click(box!.x + box!.width / 2, box!.y + box!.height / 2);
  }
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

test("leaving the shortcut tour keeps the current map tool", async ({
  page,
}) => {
  const lasso = page.getByRole("button", { name: "Lasso", exact: true });
  await lasso.click();
  const shortcut = page.getByRole("button", {
    name: "Take a tour",
    exact: true,
  });
  await shortcut.click();
  await expectWelcome(page);
  await page.keyboard.press("Escape");
  await expectTourClosed(page);
  await expect(shortcut).toBeFocused();
  await expect(lasso).toHaveAttribute("aria-pressed", "true");
});

test("the tour can finish and replay when storage is blocked", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new DOMException("Blocked", "SecurityError");
      },
    });
  });
  await page.reload();
  await startTour(page);
  for (let i = 0; i < TOTAL_STEPS; i++) await nextStep(page);
  await expectTourClosed(page);
  await page.getByRole("button", { name: "Replay tour", exact: true }).click();
  await expectWelcome(page);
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

for (const viewport of [
  { width: 375, height: 812 },
  { width: 844, height: 390 },
]) {
  test(`each tour step and its target fit at ${viewport.width} × ${viewport.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await page.reload();
    await startTour(page);
    for (let i = 0; i < TOTAL_STEPS; i++) {
      await expect(popover(page)).toBeInViewport({ ratio: 1 });
      if (i > 0) {
        const target = page.locator(
          `[data-tour="${OVERVIEW_TOUR_STEPS[i - 1].target}"].driver-active-element`,
        );
        await expect(target).toBeInViewport({ ratio: 1 });
        const box = (await popover(page).boundingBox())!;
        const focus = (await target.boundingBox())!;
        expect(
          box.y + box.height <= focus.y ||
            box.y >= focus.y + focus.height ||
            box.x + box.width <= focus.x ||
            box.x >= focus.x + focus.width,
        ).toBe(true);
      }
      const progress = page.locator(".driver-popover-progress-text");
      await expect(progress).toHaveText(`${i + 1} of ${TOTAL_STEPS}`);
      await nextStep(page);
    }
    await expectTourClosed(page);
    expect(await tourCompletion(page)).not.toBeNull();
  });
}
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

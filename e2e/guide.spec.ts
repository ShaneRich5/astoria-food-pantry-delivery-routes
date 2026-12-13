import { expect, test, type Page } from "./fixtures/test";

test("the public guide has direct section links and a planner link", async ({
  page,
}) => {
  await page.goto("/guide");
  await expect(
    page.getByRole("heading", { name: "Plan neighborhood food deliveries" }),
  ).toBeVisible();
  await page
    .getByRole("navigation", { name: "Guide sections" })
    .getByRole("link", { name: "Create delivery groups" })
    .click();
  await expect(page).toHaveURL(/#creating-groups$/);
  await expect(
    page.getByRole("link", { name: "Create delivery groups" }),
  ).toHaveAttribute("aria-current", "location");
  await expect(
    page.getByRole("heading", { name: "Create delivery groups" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Protect recipient privacy" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Open delivery planner" }),
  ).toHaveAttribute("href", "/");
});

test("the guide launches the tour once and returns to the planner on exit", async ({
  page,
}) => {
  await page.goto("/guide#walkthrough");
  await page.getByRole("link", { name: "Take a tour", exact: true }).click();
  const title = page.getByText("Welcome to the delivery planner", {
    exact: true,
  });
  await expect(title).toBeVisible();
  await expect(page).toHaveURL("/");
  await page.keyboard.press("Escape");
  await expect(title).toBeHidden();
  await expect(
    page.getByRole("button", { name: "Help", exact: true }),
  ).toBeFocused();
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Take a tour", exact: true }),
  ).toBeVisible();
  await expect(title).toBeHidden();
});

test("guide fits a narrow mobile viewport", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/guide#share-routes");
  await expect(
    page.getByRole("link", { name: "Open planner", exact: true }),
  ).toHaveAttribute("href", "/");
  await expect(
    page.getByRole("heading", { name: "Share or print routes" }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});

test("the mobile contents menu works with the keyboard and keeps the chosen heading in view", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/guide#share-routes");
  const menu = page.getByRole("navigation", { name: "Guide sections" });
  const toggle = menu.getByRole("button", { name: "In this guide" });
  await toggle.click();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Escape");
  await expect(toggle).toBeFocused();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await toggle.click();
  await menu.getByRole("link", { name: "Pick pins on the map" }).click();
  await expect(page).toHaveURL(/#understand-the-map$/);
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  const heading = page.getByRole("heading", { name: "Pick pins on the map" });
  await expect(heading).toBeInViewport({ ratio: 1 });
  expect((await heading.boundingBox())!.y).toBeGreaterThan(
    (await menu.boundingBox())!.height,
  );
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
});

test("the selection examples explain each gesture and picking a shared pin", async ({
  page,
}) => {
  await page.goto("/guide#understand-the-map");
  const tools = page.getByRole("group", { name: "Compare selection tools" });
  await expect(tools.getByRole("button", { name: "Lasso" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.getByText("4 deliveries picked · 4 bags")).toBeVisible();
  for (const [tool, instruction] of [
    ["Select", "1 delivery picked · 1 bag"],
    ["Polygon", "at least three corners"],
    ["Box", "drag diagonally"],
    ["Lasso", "Trace a loop"],
  ]) {
    const button = tools.getByRole("button", { name: tool });
    await button.click();
    await expect(button).toHaveAttribute("aria-pressed", "true");
    await expect(
      page.locator('[aria-live="polite"]').filter({ hasText: instruction }),
    ).toBeVisible();
  }
  await page.getByRole("link", { name: "move one separately" }).click();
  await expect(page).toHaveURL(/#adjust-groups$/);
  await expect(
    page.getByRole("heading", { name: "Split deliveries at the same address" }),
  ).toBeVisible();
});

test("guide content stays visible when printing", async ({ page }) => {
  await page.goto("/guide");
  await page.getByRole("button", { name: "Polygon" }).click();
  await page.emulateMedia({ media: "print" });
  for (const phrase of [
    "Tap a pin to pick it",
    "Trace a loop",
    "at least three corners",
    "drag diagonally",
  ]) {
    await expect(
      page.getByRole("listitem").filter({ hasText: phrase }),
    ).toBeVisible();
  }
  await expect(
    page.getByRole("navigation", { name: "Guide sections" }),
  ).toBeHidden();
  await expect(
    page.getByRole("heading", { name: "Common questions" }),
  ).toBeVisible();
});

test("every guide screenshot loads and is described", async ({ page }) => {
  await page.goto("/guide");
  const images = page.locator("main figure img");
  await expect(images).toHaveCount(8);
  for (const image of await images.all()) {
    await image.scrollIntoViewIfNeeded();
    expect((await image.getAttribute("alt"))?.length).toBeGreaterThan(20);
    await expect
      .poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth))
      .toBeGreaterThan(0);
  }
  await expect(page.locator("main figure figcaption")).toHaveCount(8);
});

/** The page size the browser prints at, from the PDF it makes. */
async function printedPageSize(page: Page) {
  const pdf = (await page.pdf({ preferCSSPageSize: true })).toString("latin1");
  return pdf.match(/\/MediaBox\s*\[([^\]]*)\]/)?.[1].trim();
}

test("the guide prints in portrait without changing map sheets", async ({
  page,
}) => {
  await page.goto("/guide");
  // US Letter portrait, in points.
  expect(await printedPageSize(page)).toBe("0 0 612 792");
  // The map sheets keep the landscape default.
  await page.goto("/print");
  expect(await printedPageSize(page)).toBe("0 0 792 612");
});

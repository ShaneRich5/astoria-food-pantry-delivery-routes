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
    page.getByRole("heading", { name: "Create delivery groups" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Protect recipient privacy" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Open delivery planner" }),
  ).toHaveAttribute("href", "/");
});

test("guide fits a narrow mobile viewport", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/guide#share-routes");
  await expect(
    page.getByRole("heading", { name: "Share or print routes" }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});

test("guide content stays visible when printing", async ({ page }) => {
  await page.goto("/guide");
  await page.emulateMedia({ media: "print" });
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

test("the guide explains the planner walkthrough", async ({ page }) => {
  await page.goto("/guide");
  await page
    .getByRole("navigation", { name: "Guide sections" })
    .getByRole("link", { name: "Take the walkthrough" })
    .click();
  await expect(page).toHaveURL(/#walkthrough$/);
  const section = page.locator("#walkthrough");
  await expect(section).toContainText(
    "open Help and choose Take the walkthrough",
  );
  await expect(section).toContainText("Replay walkthrough");
});

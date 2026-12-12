import { expect, test } from "@playwright/test";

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

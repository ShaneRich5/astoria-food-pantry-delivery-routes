import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { openMoreTools } from "./helpers";

test("the downloaded template imports back as one delivery", async ({
  page,
}) => {
  await page.goto("/");
  await openMoreTools(page);

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download template" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("deliveries-template.csv");
  const template = await readFile(await download.path());

  page.once("dialog", (dialog) => void dialog.accept());
  const chooserPromise = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Replace with CSV" }).click();
  const chooser = await chooserPromise;
  await chooser.setFiles({
    name: "deliveries-template.csv",
    mimeType: "text/csv",
    buffer: template,
  });

  await expect(
    page.getByText("Replaced deliveries with 1 from deliveries-template.csv."),
  ).toBeVisible();
  await expect(page.locator(".leaflet-marker-icon")).toHaveCount(2); // + pantry
});

test("Google Sheets controls are hidden", async ({ page }) => {
  await page.goto("/");
  await openMoreTools(page);
  await expect(
    page.getByRole("heading", { name: "Import deliveries" }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: "Google Sheet" })).toHaveCount(
    0,
  );
  await expect(
    page.getByRole("button", { name: "Save to Sheets" }),
  ).toHaveCount(0);
});

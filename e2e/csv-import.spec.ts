import { readFile } from "node:fs/promises";
import { expect, test } from "./fixtures/test";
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

test("Import is reachable without opening More tools", async ({ page }) => {
  await page.goto("/");
  const moreTools = page.locator("details", {
    has: page.locator("summary", { hasText: "More tools" }),
  });
  await expect(moreTools).not.toHaveAttribute("open", "");
  await expect(page.getByRole("button", { name: "Import" })).toBeVisible();

  const before = Number(await page.getByTestId("total-count").innerText());
  const chooserPromise = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Import" }).click();
  const chooser = await chooserPromise;
  await chooser.setFiles({
    name: "one.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(
      "Name,Address,Latitude,Longitude\nTest Person,1 Example St,40.76,-73.92\n",
    ),
  });
  await expect(page.getByText(/from one\.csv/)).toBeVisible();
  await expect(page.getByTestId("total-count")).toHaveText(`${before + 1}`);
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

import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "./fixtures/test";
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

const ADDRESS_ONLY_CSV = [
  "Name,Address,Latitude,Longitude",
  "Fictional Person One,1 Test St Astoria NY,,",
  "Fictional Person Two,2 Nowhere Ln Astoria NY,,",
  "Fictional Person Three,3 Sample Ave Astoria NY,40.77,-73.92",
].join("\n");

async function importCsv(page: Page, name: string, csv: string) {
  await openMoreTools(page);
  page.once("dialog", (dialog) => void dialog.accept());
  const chooserPromise = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Replace with CSV" }).click();
  const chooser = await chooserPromise;
  await chooser.setFiles({
    name,
    mimeType: "text/csv",
    buffer: Buffer.from(csv),
  });
}

test("rows without coordinates are looked up, and unplaced ones are listed", async ({
  page,
}) => {
  await page.route("**/api/geocode?*", (route) => {
    const address = new URL(route.request().url()).searchParams.get("address");
    return route.fulfill({
      json: address?.startsWith("2 Nowhere")
        ? { status: "not_found" }
        : {
            status: "found",
            latitude: 40.7701,
            longitude: -73.9201,
            precise: true,
            matched: "1 Test St, Astoria, NY 11105",
          },
    });
  });
  await page.goto("/");
  await importCsv(page, "addresses.csv", ADDRESS_ONLY_CSV);

  await expect(page.getByText(/Replaced deliveries with 2 from/)).toBeVisible();
  await expect(
    page.getByText(/Couldn't place 1 row\(s\).*Row 3 \(2 Nowhere Ln/),
  ).toBeVisible();
  await expect(page.locator(".leaflet-marker-icon")).toHaveCount(3); // + pantry
});

test("without address lookup set up, address-only rows are reported", async ({
  page,
}) => {
  await page.goto("/");
  await importCsv(page, "addresses.csv", ADDRESS_ONLY_CSV);

  await expect(page.getByText(/Replaced deliveries with 1 from/)).toBeVisible();
  await expect(
    page.getByText(
      /Couldn't place 2 row\(s\).*address lookup failed.*Row 2 \(1 Test St.*Row 3 \(2 Nowhere Ln/,
    ),
  ).toBeVisible();
});

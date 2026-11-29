import { expect, test, type Page } from "@playwright/test";
import type { Delivery, Route } from "../lib/types";
import { openMoreTools } from "./helpers";

function delivery(n: number, lngOffset: number): Delivery {
  return {
    id: `d${n}`,
    recipientName: `Person ${n}`,
    address: `${n} Test St`,
    latitude: 40.766 + (n % 2) * 0.002,
    longitude: -73.916 + lngOffset,
  };
}

// A zigzag: visiting in this order doubles back on itself.
const d1 = delivery(1, 0.006);
const d2 = delivery(2, 0.002);
const d3 = delivery(3, 0.008);
const d4 = delivery(4, 0.004);
const d5 = delivery(5, -0.004);

const walker: Route = {
  id: "group-a",
  name: "Walker 1",
  type: "walk",
  color: "#2563eb",
  stops: [d1, d2, d3, d4].map((delivery, i) => ({ delivery, order: i + 1 })),
};
const driver: Route = {
  id: "group-b",
  name: "Driver 1",
  type: "car",
  color: "#16a34a",
  stops: [{ delivery: d5, order: 1 }],
};

function seed(page: Page) {
  return page.addInitScript(
    (state) => {
      if (window.sessionStorage.getItem("seeded")) return;
      window.sessionStorage.setItem("seeded", "1");
      window.localStorage.setItem(
        "astoria-route-planner",
        JSON.stringify(state),
      );
    },
    {
      deliveries: [d1, d2, d3, d4, d5],
      routes: [walker, driver],
      unassigned: [],
      settings: {},
      deliverySource: "mock",
    },
  );
}

const card = (page: Page, id: string) =>
  page.locator(`[data-route-id="${id}"]`);
const stopNames = (page: Page, id: string) =>
  card(page, id)
    .locator("li[data-delivery-id] div.font-medium")
    .allInnerTexts();

async function open(page: Page, id: string) {
  await card(page, id).locator("div").first().click();
}

/** Stands in for the directions service. */
function directions(page: Page, ok: boolean) {
  return page.route("**/api/route-geometry", (route) =>
    ok
      ? route.fulfill({
          json: {
            path: [
              [40.766, -73.916],
              [40.767, -73.91],
            ],
            distanceMeters: 1609.344 * 1.4,
            durationSeconds: 25 * 60,
          },
        })
      : route.fulfill({
          status: 502,
          json: { error: "ORS_API_KEY is not configured" },
        }),
  );
}

test("Suggest stop order changes one group's order and nothing else", async ({
  page,
}) => {
  await directions(page, false);
  await seed(page);
  await page.goto("/");
  await open(page, "group-a");
  const before = await stopNames(page, "group-a");

  await card(page, "group-a")
    .getByRole("button", { name: "Suggest stop order" })
    .click();
  await expect(page.getByRole("status")).toContainText(
    "Who's in it didn't change",
  );
  const after = await stopNames(page, "group-a");
  expect(after).not.toEqual(before);
  expect([...after].sort()).toEqual([...before].sort());
  await expect(card(page, "group-b")).toContainText("Car · 1 stop");
  await expect(
    card(page, "group-a").locator("li[data-delivery-id] span.w-4"),
  ).toHaveText(["1", "2", "3", "4"]);
});

test("stops can be put in order by hand, and leaving renumbers the rest", async ({
  page,
}) => {
  await directions(page, false);
  await seed(page);
  await page.goto("/");
  await open(page, "group-a");

  await page.getByRole("button", { name: "Move Person 3 earlier" }).click();
  expect(await stopNames(page, "group-a")).toEqual([
    "Person 1",
    "Person 3",
    "Person 2",
    "Person 4",
  ]);
  await page.getByRole("button", { name: "Move Person 1 later" }).click();
  expect(await stopNames(page, "group-a")).toEqual([
    "Person 3",
    "Person 1",
    "Person 2",
    "Person 4",
  ]);

  // Taking a stop out keeps everyone else's order, renumbered.
  await card(page, "group-a")
    .getByRole("button", { name: "Edit pins" })
    .click();
  await page
    .locator(".leaflet-marker-icon", {
      has: page.locator('[data-delivery-id="d1"]'),
    })
    .click();
  expect(await stopNames(page, "group-a")).toEqual([
    "Person 3",
    "Person 2",
    "Person 4",
  ]);
  await expect(
    card(page, "group-a").locator("li[data-delivery-id] span.w-4"),
  ).toHaveText(["1", "2", "3"]);
});

test("importing deliveries leaves every group as it was", async ({ page }) => {
  await directions(page, false);
  await seed(page);
  await page.goto("/");
  await expect(page.locator("[data-route-id]")).toHaveCount(2);
  const groups = await page.locator("[data-route-id]").allInnerTexts();

  await openMoreTools(page);
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download template" }).click();
  const template = await (await download).path();
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Add from CSV" }).click();
  await (await chooser).setFiles(template);

  await expect(page.getByTestId("unassigned-count")).toHaveText("1");
  expect(await page.locator("[data-route-id]").allInnerTexts()).toEqual(groups);
});

test("when directions fail, the group stays as it is and says why", async ({
  page,
}) => {
  await directions(page, false);
  await seed(page);
  await page.goto("/");
  await open(page, "group-a");
  const before = await stopNames(page, "group-a");

  const note = card(page, "group-a").getByRole("note");
  await expect(note).toContainText(
    "Street directions didn't load: street directions aren't set up on this server yet",
  );
  await expect(note).toContainText(
    "The group and its stop order are unchanged",
  );
  await expect(card(page, "group-a")).toContainText(
    /~\d+\.\d mi straight line/,
  );
  expect(await stopNames(page, "group-a")).toEqual(before);

  // Once the service is back, Try again loads them.
  await page.unrouteAll();
  await directions(page, true);
  await note.getByRole("button", { name: "Try again" }).click();
  await expect(note).toHaveCount(0);
  await expect(card(page, "group-a")).toContainText("1.4 mi · 25 min");
});

test("a car group asks for driving directions", async ({ page }) => {
  const profiles: string[] = [];
  await page.route("**/api/route-geometry", async (route) => {
    profiles.push(route.request().postDataJSON().profile);
    await route.fulfill({ status: 502, json: { error: "offline" } });
  });
  await seed(page);
  await page.goto("/");
  await expect
    .poll(() => [...profiles].sort())
    .toEqual(["driving-car", "foot-walking"]);
});

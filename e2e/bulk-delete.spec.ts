import { expect, test, type Page } from "./fixtures/test";
import {
  openFirstGroup,
  openMoreTools,
  suggestGroups,
  totalDeliveries,
} from "./helpers";
import { deleteDeliveries, deleteGroups } from "../lib/bulkDelete";
import type { Delivery, Route } from "../lib/types";

function delivery(id: string): Delivery {
  return {
    id,
    recipientName: id,
    address: "",
    latitude: 40.77,
    longitude: -73.92,
  };
}

function route(id: string, ids: string[], locked = false): Route {
  return {
    id,
    name: id,
    type: "walk",
    color: "#2563eb",
    stops: ids.map((d, i) => ({ delivery: delivery(d), order: i + 1 })),
    locked,
  };
}

function plan() {
  const deliveries = ["a", "b", "c", "d", "e"].map(delivery);
  return {
    deliveries,
    routes: [route("Open", ["a", "b"]), route("Locked", ["c"], true)],
    unassigned: [delivery("d"), delivery("e")],
  };
}

test("deleting deliveries leaves a locked group's deliveries alone", () => {
  const result = deleteDeliveries(plan(), ["a", "c", "d"]);

  expect(result.removed.map((d) => d.id)).toEqual(["a", "d"]);
  expect(result.keptLocked.map((k) => k.delivery.id)).toEqual(["c"]);
  expect(result.deliveries.map((d) => d.id)).toEqual(["b", "c", "e"]);
  expect(result.routes[0].stops).toEqual([
    { delivery: expect.objectContaining({ id: "b" }), order: 1 },
  ]);
  expect(result.routes[1].stops.map((s) => s.delivery.id)).toEqual(["c"]);
  expect(result.unassigned.map((d) => d.id)).toEqual(["e"]);
});

test("deleting groups skips locked ones and keeps or deletes their deliveries", () => {
  const kept = deleteGroups(plan(), ["Open", "Locked"], "unassign");
  expect(kept.removedRoutes.map((r) => r.id)).toEqual(["Open"]);
  expect(kept.keptLocked.map((r) => r.id)).toEqual(["Locked"]);
  expect(kept.routes.map((r) => r.id)).toEqual(["Locked"]);
  expect(kept.deliveries).toHaveLength(5);
  expect(kept.unassigned.map((d) => d.id)).toEqual(["d", "e", "a", "b"]);

  const gone = deleteGroups(plan(), ["Open"], "delete");
  expect(gone.deliveryCount).toBe(2);
  expect(gone.deliveries.map((d) => d.id)).toEqual(["c", "d", "e"]);
  expect(gone.unassigned.map((d) => d.id)).toEqual(["d", "e"]);
});

async function turnOnBulkDelete(page: Page) {
  await openMoreTools(page);
  await page.getByLabel("Show bulk delete").check();
}

/** Accepts the next confirmation, after checking what it asks. */
function acceptNextDialog(page: Page, expected: string | RegExp) {
  page.once("dialog", (dialog) => {
    expect(dialog.message()).toMatch(expected);
    void dialog.accept();
  });
}

test("bulk delete stays hidden until it's turned on", async ({ page }) => {
  await page.goto("/");
  await suggestGroups(page);
  const card = await openFirstGroup(page);
  await card
    .locator("li[data-delivery-id] input[type=checkbox]")
    .first()
    .check();

  const picked = page.getByRole("region", { name: "Picked deliveries" });
  const groups = page.getByRole("region", { name: "Groups" });
  await expect(picked.getByRole("button", { name: "Move" })).toBeVisible();
  await expect(picked.getByRole("button", { name: "Delete" })).toHaveCount(0);
  await expect(groups.getByRole("button", { name: "Select" })).toHaveCount(0);
  // Test data is folded away, so look for the button by its text.
  const clearAll = page.locator("button", { hasText: "Clear everything" });
  await expect(clearAll).toHaveCount(0);

  await turnOnBulkDelete(page);
  await expect(picked.getByRole("button", { name: "Delete" })).toBeVisible();
  await expect(groups.getByRole("button", { name: "Select" })).toBeVisible();
  await expect(clearAll).toHaveCount(1);

  // The setting is saved with the plan.
  await page.reload();
  await openMoreTools(page);
  await expect(page.getByLabel("Show bulk delete")).toBeChecked();
});

test("picked deliveries can be deleted together, and Undo brings them back", async ({
  page,
}) => {
  await page.goto("/");
  await turnOnBulkDelete(page);
  const total = await totalDeliveries(page);
  const boxes = page.locator(".unassigned-list input[type=checkbox]");
  await boxes.nth(0).check();
  await boxes.nth(1).check();
  await boxes.nth(2).check();

  const picked = page.getByRole("region", { name: "Picked deliveries" });
  // Cancelling keeps them.
  page.once("dialog", (dialog) => void dialog.dismiss());
  await picked.getByRole("button", { name: "Delete" }).click();
  await expect(page.getByTestId("total-count")).toHaveText(String(total));

  acceptNextDialog(page, /^Delete 3 picked deliveries\?/);
  await picked.getByRole("button", { name: "Delete" }).click();
  await expect(page.getByTestId("total-count")).toHaveText(String(total - 3));
  await expect(page.getByRole("status")).toContainText("Deleted 3 deliveries");
  await expect(picked.getByRole("button", { name: "Delete" })).toHaveCount(0);

  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByTestId("total-count")).toHaveText(String(total));
});

test("checked groups can be deleted, keeping or deleting their deliveries", async ({
  page,
}) => {
  await page.goto("/");
  await suggestGroups(page);
  await turnOnBulkDelete(page);
  const total = await totalDeliveries(page);
  const cards = page.locator("[data-route-id]");
  const groupCount = await cards.count();
  expect(groupCount).toBeGreaterThan(1);

  // Lock the first group: it can't be checked, and stays.
  await cards.first().getByRole("button", { name: "Lock" }).click();
  const lockedName = await cards.first().getByLabel("Group name").inputValue();

  const groups = page.getByRole("region", { name: "Groups" });
  await groups.getByRole("button", { name: "Select" }).click();
  await expect(cards.first().getByRole("checkbox").first()).toBeDisabled();
  const bar = page.getByRole("group", { name: "Delete groups" });
  await expect(
    bar.getByRole("button", { name: "Delete groups", exact: true }),
  ).toBeDisabled();
  await bar.getByLabel("Select all").check();
  await expect(bar).toContainText(`${groupCount - 1} groups checked`);

  // A closed card says how many stops it has ("Walk · 4 stops · 5 bags").
  const lockedStops = Number(
    /(\d+) stops?/.exec(await cards.first().innerText())?.[1],
  );
  expect(lockedStops).toBeGreaterThan(0);
  acceptNextDialog(page, `Delete ${groupCount - 1} groups?`);
  await bar.getByRole("button", { name: "Delete groups", exact: true }).click();
  await expect(cards).toHaveCount(1);
  await expect(cards.first().getByLabel("Group name")).toHaveValue(lockedName);
  await expect(page.getByTestId("total-count")).toHaveText(String(total));
  await expect(page.getByTestId("assigned-count")).toHaveText(
    String(lockedStops),
  );
  await expect(page.getByRole("group", { name: "Delete groups" })).toHaveCount(
    0,
  );

  // Undo, then delete them with their deliveries.
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(cards).toHaveCount(groupCount);
  await groups.getByRole("button", { name: "Select" }).click();
  await bar.getByLabel("Select all").check();
  acceptNextDialog(page, /and the \d+ deliveries in them\?/);
  await bar
    .getByRole("button", { name: "Delete groups and deliveries" })
    .click();
  await expect(cards).toHaveCount(1);
  await expect(page.getByTestId("unassigned-count")).toHaveText("0");
  await expect(page.getByTestId("total-count")).toHaveText(String(lockedStops));
});

test("everything not in a group, or the whole plan, can be deleted", async ({
  page,
}) => {
  await page.goto("/");
  await turnOnBulkDelete(page);
  const total = await totalDeliveries(page);

  acceptNextDialog(page, `Delete all ${total} deliveries not in a group?`);
  await page
    .locator(".unassigned-list")
    .getByRole("button", { name: "Delete all" })
    .click();
  await expect(page.getByTestId("total-count")).toHaveText("0");

  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByTestId("total-count")).toHaveText(String(total));

  await page.getByText("Test data").click();
  acceptNextDialog(page, /^Clear everything\?/);
  await page.getByRole("button", { name: "Clear everything" }).click();
  await expect(page.getByTestId("total-count")).toHaveText("0");
  await expect(page.getByRole("status")).toContainText(
    `Cleared ${total} deliveries`,
  );
});

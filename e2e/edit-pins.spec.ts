import { expect, test, type Page } from "./fixtures/test";
import { moveRespectingLocks } from "../lib/routeEdits";
import type { Delivery, Route } from "../lib/types";

function delivery(n: number): Delivery {
  return {
    id: `d${n}`,
    recipientName: `Person ${n}`,
    address: `${n} Test St`,
    // Spread out east of the pantry so no two pins overlap.
    latitude: 40.766,
    longitude: -73.912 + n * 0.0025,
  };
}

const [d1, d2, d3, d4] = [1, 2, 3, 4].map(delivery);

function seed(page: Page, routes: Route[], unassigned: Delivery[]) {
  return page.addInitScript(
    (state) => {
      // Only on the first load, so a reload shows what was saved.
      if (window.sessionStorage.getItem("seeded")) return;
      window.sessionStorage.setItem("seeded", "1");
      window.localStorage.setItem(
        "astoria-route-planner",
        JSON.stringify(state),
      );
    },
    {
      deliveries: [d1, d2, d3, d4],
      routes,
      unassigned,
      settings: {},
      deliverySource: "mock",
    },
  );
}

const groupA: Route = {
  id: "group-a",
  name: "Walker 1",
  type: "walk",
  color: "#2563eb",
  stops: [{ delivery: d1, order: 1 }],
};
const groupB: Route = {
  id: "group-b",
  name: "Walker 2",
  type: "walk",
  color: "#16a34a",
  stops: [],
};

const pin = (page: Page, id: string) =>
  page.locator(".leaflet-marker-icon", {
    has: page.locator(`[data-delivery-id="${id}"]`),
  });
const card = (page: Page, id: string) =>
  page.locator(`[data-route-id="${id}"]`);
const banner = (page: Page) => page.getByRole("region", { name: /^Editing / });

async function startEditing(page: Page, routeId: string) {
  const c = card(page, routeId);
  if ((await c.getByRole("button", { name: "Edit pins" }).count()) === 0) {
    await c.locator("div").first().click();
  }
  await c.getByRole("button", { name: "Edit pins" }).click();
}

test("one tap adds, removes and moves a pin over from another group", async ({
  page,
}) => {
  await seed(page, [groupA, groupB], [d2, d3, d4]);
  await page.goto("/");
  await startEditing(page, "group-b");
  await expect(page.getByText("Editing Walker 2")).toBeVisible();

  // Add two that weren't in a group.
  await pin(page, "d2").click();
  await pin(page, "d3").click();
  await expect(card(page, "group-b")).toContainText("2 stops · 2 bags");
  await expect(page.getByText("Editing Walker 2")).toBeVisible();
  await expect(page.getByRole("status").first()).toHaveText(
    "Added Person 3 to Walker 2 as stop 2.",
  );
  await expect(page.getByTestId("unassigned-count")).toHaveText("1");

  // Take one back out.
  await pin(page, "d2").click();
  await expect(card(page, "group-b")).toContainText("1 stop · 1 bag");
  await expect(page.getByRole("status").first()).toHaveText(
    "Took Person 2 out of Walker 2.",
  );

  // A pin in Walker 1 moves over, and says where from.
  await pin(page, "d1").click();
  await expect(page.getByRole("status").first()).toHaveText(
    "Moved Person 1 from Walker 1 to Walker 2 as stop 1.",
  );
  await expect(card(page, "group-a")).toContainText("0 stops");
  await expect(card(page, "group-b")).toContainText("2 stops");

  // Done ends editing; picking deliveries is still there to use.
  await banner(page).getByRole("button", { name: "Done", exact: true }).click();
  await expect(page.getByText("Editing Walker 2")).toHaveCount(0);
  await page.getByRole("button", { name: "Select", exact: true }).click();
  await page.getByRole("menuitem", { name: "Tap pins" }).click();
  await pin(page, "d4").click();
  await expect(
    page.getByRole("region", { name: "Picked deliveries" }),
  ).toContainText("1 delivery picked");
});

test("a locked group can't gain or lose anyone", async ({ page }) => {
  await seed(page, [{ ...groupA, locked: true }, groupB], [d2, d3, d4]);
  await page.goto("/");

  // Its own Edit pins is off.
  await card(page, "group-a").locator("div").first().click();
  await expect(
    card(page, "group-a").getByRole("button", { name: "Edit pins" }),
  ).toBeDisabled();
  await expect(
    card(page, "group-a").getByRole("button", { name: "Delete group" }),
  ).toBeDisabled();

  // Tapping its pin while editing another group leaves it where it is.
  await startEditing(page, "group-b");
  await pin(page, "d1").click();
  await expect(page.getByRole("status").first()).toContainText(
    "stayed in Walker 1, which is locked",
  );
  await expect(card(page, "group-a")).toContainText("1 stop");
  await expect(card(page, "group-b")).toContainText("0 stops");

  // Nor can it be moved there from its pin's popup.
  await banner(page).getByRole("button", { name: "Done", exact: true }).click();
  await pin(page, "d2").click();
  await page
    .locator(".leaflet-popup")
    .getByLabel("Move to")
    .selectOption("Walker 1 (1)");
  await expect(page.getByRole("status").first()).toContainText(
    "Walker 1 is locked",
  );
  await expect(card(page, "group-a")).toContainText("1 stop");
});

test("Undo and Redo step through taps, and the plan survives a reload", async ({
  page,
}) => {
  await seed(page, [groupA, groupB], [d2, d3, d4]);
  await page.goto("/");
  await startEditing(page, "group-b");
  await pin(page, "d2").click();
  await pin(page, "d3").click();
  await pin(page, "d1").click();
  await expect(card(page, "group-b")).toContainText("3 stops");

  // Undo right from the editing banner, and still editing afterwards.
  await banner(page).getByRole("button", { name: "Undo" }).click();
  await expect(card(page, "group-b")).toContainText("2 stops");
  await expect(card(page, "group-a")).toContainText("1 stop");
  await expect(page.getByText("Editing Walker 2")).toBeVisible();

  await page.getByRole("button", { name: "Undo" }).first().click();
  await expect(card(page, "group-b")).toContainText("1 stop");
  await page.getByRole("button", { name: "Redo" }).click();
  await expect(card(page, "group-b")).toContainText("2 stops");

  // Stop order is part of it too.
  const rows = card(page, "group-b").locator("li[data-delivery-id]");
  const before = await rows.allInnerTexts();
  await rows.nth(1).dragTo(rows.nth(0), { targetPosition: { x: 40, y: 2 } });
  await expect.poll(() => rows.allInnerTexts()).not.toEqual(before);
  await page.getByRole("button", { name: "Undo" }).first().click();
  await expect.poll(() => rows.allInnerTexts()).toEqual(before);

  await page.reload();
  await expect(card(page, "group-b")).toContainText("2 stops");
  await expect(card(page, "group-a")).toContainText("1 stop");
  await expect(page.getByTestId("unassigned-count")).toHaveText("1");
});

test("moves leave locked groups exactly as they were", () => {
  const locked = { ...groupA, locked: true };
  const result = moveRespectingLocks(
    [locked, groupB],
    [d2],
    ["d1", "d2"],
    "group-b",
    { latitude: 40.766, longitude: -73.916 },
  );
  expect(result.moved).toEqual(["d2"]);
  expect(result.keptLocked.map((k) => k.deliveryId)).toEqual(["d1"]);
  expect(result.routes[0]).toEqual(locked);

  const into = moveRespectingLocks([locked, groupB], [d2], ["d2"], "group-a", {
    latitude: 40.766,
    longitude: -73.916,
  });
  expect(into.lockedTarget?.id).toBe("group-a");
  expect(into.moved).toEqual([]);
});

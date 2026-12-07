import { expect, test, type Page } from "./fixtures/test";
import { idsInPolygon, pointInPolygon, stackPins } from "../lib/selection";
import type { Delivery } from "../lib/types";

/** A tap on one pin, even where pins overlap at this zoom. */
async function tap(pin: ReturnType<Page["locator"]>) {
  await pin.dispatchEvent("click");
}

async function chooseTool(page: Page, name: string) {
  const label =
    name === "Tap pins"
      ? "Select"
      : name === "Draw around"
        ? "Lasso"
        : name === "Corners (shape)"
          ? "Polygon"
          : name;
  await page.getByRole("button", { name: label, exact: true }).click();
}

const pickedBar = (page: Page) =>
  page.getByRole("region", { name: "Picked deliveries" });

/** Draws a closed loop around the middle of the map with pointer events of
 * the given type (a mouse, or a finger). */
async function drawLoop(
  page: Page,
  pointerType: "mouse" | "touch",
  shape: "circle" | "box",
) {
  const map = page.locator(".leaflet-container");
  const box = (await map.boundingBox())!;
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  const r = Math.min(box.width, box.height) * 0.42;
  const points: [number, number][] =
    shape === "circle"
      ? Array.from({ length: 25 }, (_, i) => {
          const a = (i / 24) * Math.PI * 2;
          return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
        })
      : [
          [cx - r, cy - r],
          [cx, cy],
          [cx + r, cy + r],
        ];
  await map.evaluate(
    (el, { points, pointerType }) => {
      const fire = (type: string, [x, y]: [number, number]) =>
        el.dispatchEvent(
          new PointerEvent(type, {
            clientX: x,
            clientY: y,
            pointerId: 7,
            pointerType,
            isPrimary: true,
            bubbles: true,
            button: 0,
          }),
        );
      fire("pointerdown", points[0]);
      for (const p of points.slice(1)) fire("pointermove", p);
      fire("pointerup", points[points.length - 1]);
    },
    { points, pointerType },
  );
}

test("tap pins to pick and un-pick them, then clear", async ({ page }) => {
  await page.goto("/");
  await chooseTool(page, "Tap pins");
  const pins = page.locator(".leaflet-marker-icon").filter({
    hasNot: page.locator("svg"),
  });

  // No popup opens; the pin is picked.
  await tap(pins.nth(0));
  await tap(pins.nth(1));
  await expect(page.locator(".leaflet-popup")).toHaveCount(0);
  await expect(pickedBar(page)).toContainText("2 deliveries picked · 2 bags");

  await tap(pins.nth(1));
  await expect(pickedBar(page)).toContainText("1 delivery picked");

  await pickedBar(page).getByRole("button", { name: "Clear" }).click();
  await expect(pickedBar(page)).toContainText("0 deliveries picked");

  await tap(pins.nth(2));
  await expect(pickedBar(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(pickedBar(page)).toContainText("0 deliveries picked");
  // Escape also put the tool down.
  await expect(
    page.getByRole("button", { name: "Select", exact: true }),
  ).toBeVisible();
});

test("draw around deliveries and make a named car group of them", async ({
  page,
}) => {
  await page.goto("/");
  const total = Number(await page.getByTestId("total-count").innerText());

  await chooseTool(page, "Draw around");
  await drawLoop(page, "mouse", "circle");
  await expect(pickedBar(page)).toBeVisible();
  const picked = Number(
    (await pickedBar(page).innerText()).match(/(\d+) deliver/)![1],
  );
  expect(picked).toBeGreaterThan(1);

  await pickedBar(page).getByRole("button", { name: "New group" }).click();
  const dialog = page.getByRole("dialog", { name: "Create group" });
  await dialog.getByText("Car", { exact: true }).click();
  await expect(dialog.getByLabel("Name")).toHaveValue("Driver 1");
  await dialog.getByLabel("Name").fill("Tuesday car");
  await dialog.getByLabel(/^Color 3/).check({ force: true });
  await dialog.getByRole("button", { name: "Create group" }).click();

  const card = page.locator("[data-route-id]");
  await expect(card).toHaveCount(1);
  await expect(card.getByLabel("Group name")).toHaveValue("Tuesday car");
  await expect(card).toContainText(`Car · ${picked} stops · ${picked} bags`);
  await expect(page.getByTestId("assigned-count")).toHaveText(`${picked}`);
  await expect(page.getByTestId("unassigned-count")).toHaveText(
    `${total - picked}`,
  );
  await expect(pickedBar(page)).toContainText("0 deliveries picked");

  // Making the group put the Select tool down.
  await expect(
    page.getByRole("button", { name: "Select", exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Tap pins to pick them.")).toHaveCount(0);

  // Edit pins, then Done, doesn't bring the tool back, even if it was on.
  await chooseTool(page, "Tap pins");
  await card.getByRole("button", { name: "Edit pins" }).click();
  await page
    .getByRole("region", { name: /^Editing / })
    .getByRole("button", { name: "Done", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Select", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Done selecting" }),
  ).toHaveCount(0);

  // The whole thing undoes as one step.
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.locator("[data-route-id]")).toHaveCount(0);
  await expect(page.getByTestId("unassigned-count")).toHaveText(`${total}`);
});

test("a box drawn with a finger picks deliveries too", async ({ page }) => {
  await page.goto("/");
  await chooseTool(page, "Box");
  await drawLoop(page, "touch", "box");
  await expect(pickedBar(page)).toContainText(/\d+ deliver/);
});

test("corners: tap out a shape and finish it", async ({ page }) => {
  await page.goto("/");
  await chooseTool(page, "Corners (shape)");
  const map = page.locator(".leaflet-container");
  const box = (await map.boundingBox())!;
  const finish = page.getByRole("button", { name: "Finish" });
  await expect(finish).toBeDisabled();
  for (const [fx, fy] of [
    [0.15, 0.25],
    [0.85, 0.25],
    [0.85, 0.85],
    [0.15, 0.85],
  ]) {
    await map.click({
      position: { x: box.width * fx, y: box.height * fy },
      force: true,
    });
  }
  await finish.click();
  await expect(pickedBar(page)).toContainText(/\d+ deliver/);
});

test("moving picked deliveries takes them out of their old group, and deleting a group frees its stops", async ({
  page,
}) => {
  await page.goto("/");
  await chooseTool(page, "Tap pins");
  const pins = page.locator(".leaflet-marker-icon").filter({
    hasNot: page.locator("svg"),
  });
  await tap(pins.nth(0));
  await tap(pins.nth(1));
  await pickedBar(page).getByRole("button", { name: "New group" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Create group" })
    .click();

  // Making a group puts the tool down; pick it up again for the next one.
  await chooseTool(page, "Tap pins");
  await tap(pins.nth(1));
  await tap(pins.nth(2));
  await pickedBar(page).getByRole("button", { name: "New group" }).click();
  await page.getByRole("dialog").getByText("Bicycle", { exact: true }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Create group" })
    .click();

  const cards = page.locator("[data-route-id]");
  await expect(cards.nth(0)).toContainText("1 stop");
  await expect(cards.nth(1)).toContainText("Bicycle · 2 stops");
  await expect(page.getByTestId("assigned-count")).toHaveText("3");

  // Delete the bicycle group: both its stops go back, nothing else moves.
  await cards.nth(1).locator("div").first().click();
  page.once("dialog", (d) => {
    expect(d.message()).toContain("2 deliveries will go back");
    void d.accept();
  });
  await cards.nth(1).getByRole("button", { name: "Delete group" }).click();
  await expect(cards).toHaveCount(1);
  await expect(page.getByTestId("assigned-count")).toHaveText("1");
});

const twin = (id: string, name: string): Delivery => ({
  id,
  recipientName: name,
  address: "30-15 Crescent St, Astoria, NY 11102",
  latitude: 40.7678,
  longitude: -73.9268,
});

test("deliveries at one address share a pin that lists each of them", async ({
  page,
}) => {
  const a = twin("twin-a", "Ana Twin");
  const b = { ...twin("twin-b", "Bo Twin"), unit: "Apt 2" };
  await page.addInitScript(
    ({ a, b }) => {
      window.localStorage.setItem(
        "astoria-route-planner",
        JSON.stringify({
          deliveries: [a, b],
          routes: [
            {
              id: "walk-1",
              name: "Walker 1",
              type: "walk",
              color: "#2563eb",
              stops: [{ delivery: a, order: 1 }],
            },
          ],
          unassigned: [b],
          settings: {},
          deliverySource: "mock",
        }),
      );
    },
    { a, b },
  );
  await page.goto("/");

  const stack = page.locator(".leaflet-marker-icon", {
    has: page.locator("[data-stack-count='2']"),
  });
  await expect(stack).toHaveCount(1);
  await tap(stack);
  const popup = page.locator(".leaflet-popup");
  await expect(popup).toContainText("2 deliveries at 30-15 Crescent St");
  await expect(popup).toContainText("Ana Twin");
  await expect(popup).toContainText("Walker 1, stop 1");
  await expect(popup).toContainText("Bo Twin · Apt 2");
  await expect(popup).toContainText("Not in a group");

  // Each one is moved on its own, on purpose; the pin stays shared.
  await popup.getByLabel("Move Bo Twin to").selectOption("Walker 1 (1)");
  await expect(page.getByTestId("assigned-count")).toHaveText("2");
  await expect(stack).toHaveCount(1);

  // Picking the pin picks both.
  await page.keyboard.press("Escape");
  await chooseTool(page, "Tap pins");
  await tap(stack);
  await expect(pickedBar(page)).toContainText("2 deliveries picked");
});

test("shapes pick what's inside them", () => {
  const square: [number, number][] = [
    [0, 0],
    [0, 10],
    [10, 10],
    [10, 0],
  ];
  expect(pointInPolygon({ latitude: 5, longitude: 5 }, square)).toBe(true);
  expect(pointInPolygon({ latitude: 11, longitude: 5 }, square)).toBe(false);
  expect(
    idsInPolygon(
      [
        { id: "in", latitude: 1, longitude: 1 },
        { id: "out", latitude: -1, longitude: 1 },
      ],
      square,
    ),
  ).toEqual(["in"]);
});

test("same-spot deliveries stack without changing their groups", () => {
  const a = twin("a", "A");
  const b = twin("b", "B");
  const route = {
    id: "r",
    name: "Walker 1",
    type: "walk" as const,
    color: "#000",
    stops: [{ delivery: a, order: 1 }],
  };
  const stacks = stackPins([route], [b]);
  expect(stacks).toHaveLength(1);
  expect(stacks[0].members.map((m) => [m.delivery.id, m.route?.id])).toEqual([
    ["a", "r"],
    ["b", undefined],
  ]);
});

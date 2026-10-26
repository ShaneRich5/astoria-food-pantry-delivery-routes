import { expect, test } from "@playwright/test";

/**
 * Covers two things that are easy to silently break and hard to notice by
 * reading the code: whether a stop's position in its route is legible on
 * the map without hovering, and whether clicking a route's name (the most
 * obvious click target in its card) actually focuses it. Both were broken
 * before — see the "unintuitive routing / hard-to-identify pins" fix this
 * suite was added alongside.
 */

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /generate routes/i }).click();
  // Wait for the route list to reflect the generated plan before poking
  // at the map, rather than an arbitrary sleep.
  await expect(page.getByText(/generated \d+ routes/i)).toBeVisible();
});

test("delivery markers show their stop number, pantry gets its own pin", async ({
  page,
}) => {
  const markers = page.locator(".leaflet-marker-icon");
  // 15 mock deliveries + 1 pantry pin.
  await expect(markers).toHaveCount(16);

  // The pantry is the one pin with an icon (a house) instead of a number,
  // and hovering it labels it as the start.
  const pantryPin = markers.filter({ has: page.locator("svg") });
  await expect(pantryPin).toHaveCount(1);
  const startLabel = page.getByText(/^Start: /);
  await expect(startLabel).toBeHidden();
  await pantryPin.hover();
  await expect(startLabel).toBeVisible();

  // Every route starts with a "Stop 1" — at least one marker must show it.
  const stopOne = markers.filter({ hasText: "1" });
  await expect(stopOne.first()).toBeVisible();
});

test("clicking a route's name focuses it and dims the others", async ({
  page,
}) => {
  const routeNameInputs = page.locator(
    'input[type="text"][value^="Walk"], input[type="text"][value^="Bike"]',
  );

  const polylines = page.locator("path.leaflet-interactive");
  expect(await polylines.count()).toBeGreaterThan(1);

  // Clicking the name field used to do nothing — it ate the click before
  // it could reach the card's onSelect. It must now select the route.
  const firstNameInput = routeNameInputs.first();
  await firstNameInput.click();

  const opacities = await polylines.evaluateAll((paths) =>
    paths.map((p) => p.getAttribute("stroke-opacity")),
  );
  expect(opacities).toContain("1");
  expect(opacities.some((o) => o === "0.25")).toBe(true);

  // The card itself should also show its "selected" styling, not just the map.
  const card = firstNameInput.locator("xpath=ancestor::div[2]");
  await expect(card).toHaveClass(/ring-zinc-300/);
});

test("clicking a route on the map highlights its card in the sidebar", async ({
  page,
}) => {
  // The last route drawn is on top, and its card is the furthest down the
  // list, so selecting it also checks that the list scrolls to it.
  const line = page
    .locator('path.leaflet-interactive[stroke="#ffffff"]')
    .last();

  // Find a point on the line itself that nothing (a pin, another route)
  // covers; the center of its bounding box can miss a bent line.
  const point = await line.evaluate((path: SVGPathElement) => {
    const toScreen = path.getScreenCTM()!;
    const length = path.getTotalLength();
    for (let f = 0.05; f < 1; f += 0.05) {
      const p = path.getPointAtLength(length * f);
      const x = p.x * toScreen.a + p.y * toScreen.c + toScreen.e;
      const y = p.x * toScreen.b + p.y * toScreen.d + toScreen.f;
      if (document.elementFromPoint(x, y) === path) return { x, y };
    }
    return null;
  });
  expect(point).not.toBeNull();

  // Hovering names the route; clicking selects that route's card.
  await page.mouse.move(point!.x, point!.y);
  const label = await page.locator(".leaflet-tooltip").last().innerText();
  const routeName = label.split(" · ")[0];
  await page.mouse.click(point!.x, point!.y);

  const selectedCard = page.locator(".ring-zinc-300");
  await expect(selectedCard).toHaveCount(1);
  await expect(selectedCard.locator('input[type="text"]')).toHaveValue(
    routeName,
  );
  await expect(selectedCard).toBeInViewport();

  // Clicking the same route again clears the selection, like its card.
  await page.mouse.click(point!.x, point!.y);
  await expect(page.locator(".ring-zinc-300")).toHaveCount(0);
});

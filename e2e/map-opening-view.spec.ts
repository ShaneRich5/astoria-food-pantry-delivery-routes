import { expect, test } from "./fixtures/test";

test.use({ viewport: { width: 390, height: 844 } });

test("the map opens fitted to the deliveries, with every pin on screen and clear of the next", async ({
  page,
}) => {
  await page.goto("/");
  const map = page.locator(".leaflet-container");
  await expect(map).toBeVisible();
  await expect(page.locator(".leaflet-marker-icon").first()).toBeVisible();
  // Give the fit a beat to settle.
  await page.waitForTimeout(500);

  const mapBox = (await map.boundingBox())!;
  const pins = await page.locator(".leaflet-marker-icon").all();
  expect(pins.length).toBeGreaterThan(1);

  const centers: { x: number; y: number }[] = [];
  for (const pin of pins) {
    const box = (await pin.boundingBox())!;
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    expect(x).toBeGreaterThan(mapBox.x);
    expect(x).toBeLessThan(mapBox.x + mapBox.width);
    expect(y).toBeGreaterThan(mapBox.y);
    expect(y).toBeLessThan(mapBox.y + mapBox.height);
    centers.push({ x, y });
  }

  // The reason for fitting: pins at different addresses don't sit on top
  // of each other.
  for (let i = 0; i < centers.length; i++) {
    for (let j = i + 1; j < centers.length; j++) {
      const gap = Math.hypot(
        centers[i].x - centers[j].x,
        centers[i].y - centers[j].y,
      );
      expect(gap, `pins ${i} and ${j}`).toBeGreaterThan(10);
    }
  }
});

import { expect, test } from "@playwright/test";
import { POST } from "./route";

const realFetch = globalThis.fetch;
const realKey = process.env.ORS_API_KEY;

const POINTS = [
  { latitude: 40.77, longitude: -73.92 },
  { latitude: 40.76, longitude: -73.91 },
];

function directions(body: unknown) {
  return new Request("https://planner.example/api/route-geometry", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

test.afterEach(() => {
  globalThis.fetch = realFetch;
  if (realKey === undefined) delete process.env.ORS_API_KEY;
  else process.env.ORS_API_KEY = realKey;
});

test("answers 400, not a server error, for a body that isn't JSON", async () => {
  const response = await POST(directions("{"));
  expect(response.status).toBe(400);
});

test("refuses coordinates that aren't on the map", async () => {
  const response = await POST(
    directions({
      points: [POINTS[0], { latitude: 400, longitude: 0 }],
      profile: "foot-walking",
    }),
  );
  expect(response.status).toBe(400);
});

test("keeps the missing-key message the planner looks for", async () => {
  delete process.env.ORS_API_KEY;
  const response = await POST(
    directions({ points: POINTS, profile: "foot-walking" }),
  );
  expect(response.status).toBe(502);
  expect((await response.json()).error).toContain("ORS_API_KEY");
});

test("doesn't pass the upstream error body to the browser", async () => {
  process.env.ORS_API_KEY = "test-key";
  globalThis.fetch = async () =>
    new Response("internal detail from upstream", { status: 500 });
  const response = await POST(
    directions({ points: POINTS, profile: "foot-walking" }),
  );
  expect(response.status).toBe(502);
  expect(await response.text()).not.toContain("internal detail");
});

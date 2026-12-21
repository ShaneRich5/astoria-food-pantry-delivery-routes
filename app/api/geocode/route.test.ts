import { expect, test } from "@playwright/test";
import * as geocodeRoute from "./route";

const { POST } = geocodeRoute;
const realFetch = globalThis.fetch;
const realKey = process.env.GEOAPIFY_API_KEY;

function lookup(body: unknown, headers: Record<string, string> = {}) {
  return new Request("https://planner.example/api/geocode", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

test.afterEach(() => {
  globalThis.fetch = realFetch;
  if (realKey === undefined) delete process.env.GEOAPIFY_API_KEY;
  else process.env.GEOAPIFY_API_KEY = realKey;
});

test("no longer answers GET, so addresses stay out of URLs", () => {
  expect("GET" in geocodeRoute).toBe(false);
});

test("requires an address in the body", async () => {
  for (const body of [{}, { address: "   " }, "not json", { address: 42 }]) {
    const response = await POST(lookup(body));
    expect(response.status).toBe(400);
  }
});

test("refuses very long input", async () => {
  const response = await POST(lookup({ address: "x".repeat(301) }));
  expect(response.status).toBe(400);
});

test("says when the key isn't set", async () => {
  delete process.env.GEOAPIFY_API_KEY;
  const response = await POST(lookup({ address: "1 Test St" }));
  expect(response.status).toBe(503);
});

test("refuses calls from another site", async () => {
  const response = await POST(
    lookup({ address: "1 Test St" }, { "sec-fetch-site": "cross-site" }),
  );
  expect(response.status).toBe(403);
});

test("returns a match without caching the response", async () => {
  process.env.GEOAPIFY_API_KEY = "test-key";
  globalThis.fetch = async () =>
    Response.json({
      results: [
        {
          lat: 40.77,
          lon: -73.92,
          formatted: "1 Test St, Astoria, NY",
          result_type: "building",
          rank: { confidence: 1 },
        },
      ],
    });
  const response = await POST(lookup({ address: "1 Test St" }));
  expect(response.status).toBe(200);
  expect(response.headers.get("Cache-Control")).toBe("no-store");
  expect(await response.json()).toMatchObject({
    status: "found",
    latitude: 40.77,
  });
});

test("hides the upstream error and never echoes the key", async () => {
  process.env.GEOAPIFY_API_KEY = "test-key";
  globalThis.fetch = async () =>
    new Response("quota exceeded", { status: 429 });
  const response = await POST(lookup({ address: "1 Test St" }));
  expect(response.status).toBe(502);
  const text = await response.text();
  expect(text).not.toContain("test-key");
  expect(text).not.toContain("1 Test St");
});

import { expect, test } from "@playwright/test";
import { clientKey, createRateLimiter, rejectCrossSite } from "./guard";

function request(headers: Record<string, string>): Request {
  return new Request("https://planner.example/api/geocode", {
    method: "POST",
    headers,
  });
}

test.describe("rejectCrossSite", () => {
  test("lets the planner's own requests through", () => {
    expect(
      rejectCrossSite(
        request({
          host: "planner.example",
          origin: "https://planner.example",
          "sec-fetch-site": "same-origin",
        }),
      ),
    ).toBeNull();
  });

  test("lets requests without browser headers through", () => {
    expect(rejectCrossSite(request({ host: "planner.example" }))).toBeNull();
  });

  test("refuses a request the browser marks as cross-site", async () => {
    const refused = rejectCrossSite(
      request({ host: "planner.example", "sec-fetch-site": "cross-site" }),
    );
    expect(refused?.status).toBe(403);
    expect(refused?.headers.get("Cache-Control")).toBe("no-store");
  });

  test("refuses an Origin for another host", () => {
    expect(
      rejectCrossSite(
        request({ host: "planner.example", origin: "https://evil.example" }),
      )?.status,
    ).toBe(403);
  });

  test('refuses a "null" Origin', () => {
    expect(
      rejectCrossSite(request({ host: "planner.example", origin: "null" }))
        ?.status,
    ).toBe(403);
  });

  test("compares against the forwarded host behind a proxy", () => {
    expect(
      rejectCrossSite(
        request({
          host: "internal:3000",
          "x-forwarded-host": "planner.example",
          origin: "https://planner.example",
        }),
      ),
    ).toBeNull();
  });
});

test.describe("clientKey", () => {
  test("uses the first forwarded address", () => {
    expect(
      clientKey(request({ "x-forwarded-for": "203.0.113.7, 10.0.0.1" })),
    ).toBe("203.0.113.7");
  });

  test("falls back to x-real-ip, then one shared bucket", () => {
    expect(clientKey(request({ "x-real-ip": "198.51.100.2" }))).toBe(
      "198.51.100.2",
    );
    expect(clientKey(request({}))).toBe("unknown");
  });
});

test.describe("createRateLimiter", () => {
  test("allows up to the limit, then answers 429 with Retry-After", () => {
    const limiter = createRateLimiter({ limit: 2, windowMs: 60_000 });
    expect(limiter.check("a", 0)).toBeNull();
    expect(limiter.check("a", 1_000)).toBeNull();
    const refused = limiter.check("a", 15_000);
    expect(refused?.status).toBe(429);
    expect(refused?.headers.get("Retry-After")).toBe("45");
  });

  test("counts each caller separately", () => {
    const limiter = createRateLimiter({ limit: 1, windowMs: 60_000 });
    expect(limiter.check("a", 0)).toBeNull();
    expect(limiter.check("b", 0)).toBeNull();
    expect(limiter.check("a", 0)?.status).toBe(429);
  });

  test("starts a fresh window once the old one ends", () => {
    const limiter = createRateLimiter({ limit: 1, windowMs: 60_000 });
    expect(limiter.check("a", 0)).toBeNull();
    expect(limiter.check("a", 30_000)?.status).toBe(429);
    expect(limiter.check("a", 60_000)).toBeNull();
  });

  test("keeps memory bounded when many callers appear", () => {
    const limiter = createRateLimiter({
      limit: 1,
      windowMs: 60_000,
      maxKeys: 2,
    });
    limiter.check("a", 0);
    limiter.check("b", 0);
    limiter.check("c", 0); // forgets "a", the oldest
    expect(limiter.check("a", 0)).toBeNull();
  });
});

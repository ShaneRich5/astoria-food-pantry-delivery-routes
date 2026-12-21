import { expect, test } from "@playwright/test";
import nextConfig from "../next.config";
import { API_HEADERS, SECURITY_HEADERS } from "./security-headers";

function header(key: string) {
  return SECURITY_HEADERS.find((h) => h.key === key)?.value;
}

test("pages can't be framed by another site", () => {
  expect(header("X-Frame-Options")).toBe("DENY");
  expect(header("Content-Security-Policy")).toContain("frame-ancestors 'none'");
});

test("only the origin is sent to other sites", () => {
  expect(header("Referrer-Policy")).toBe("strict-origin-when-cross-origin");
});

test("content types aren't sniffed", () => {
  expect(header("X-Content-Type-Options")).toBe("nosniff");
});

test("next.config applies the headers to every path and the API", async () => {
  const rules = await nextConfig.headers!();
  expect(rules).toContainEqual({
    source: "/:path*",
    headers: SECURITY_HEADERS,
  });
  expect(rules).toContainEqual({ source: "/api/:path*", headers: API_HEADERS });
});

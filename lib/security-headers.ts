/**
 * Response headers sent on every page and API route (wired up in
 * next.config.ts). The planner shows recipients' names, addresses and phone
 * numbers, so it should never be framed by another site, sniffed as another
 * content type or leak its full URL to the map tile servers.
 *
 * There is deliberately no full Content-Security-Policy yet: Leaflet tiles,
 * Driver.js and the (hidden) Google Picker each need allowances that should
 * be tested on a preview deployment first. `frame-ancestors` is the part
 * that's safe today.
 */
export const SECURITY_HEADERS: { key: string; value: string }[] = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Cross-origin requests (map tiles, directions) see only the origin.
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  },
  // Browsers ignore this over plain http, so local `npm run dev` is unaffected.
  { key: "Strict-Transport-Security", value: "max-age=63072000" },
];

/** Search engines have no business indexing the API. */
export const API_HEADERS: { key: string; value: string }[] = [
  { key: "X-Robots-Tag", value: "noindex, nofollow" },
];

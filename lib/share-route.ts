import {
  CONTACT_LABELS,
  type RouteSheet,
  type RouteSheetStop,
} from "./route-sheet";
import type { RouteType } from "./types";

/**
 * Turning one group's route sheet into something an organizer can hand to
 * a volunteer: plain text for a message, or a self-contained HTML file.
 * Nothing here talks to a server; the output only leaves the device when
 * the organizer sends it to someone.
 */

export interface ShareOptions {
  /** Phone numbers and call/text preference. Off unless asked for. */
  includePhones: boolean;
  /** Organizer notes, on top of delivery instructions. Off unless asked. */
  includeNotes: boolean;
}

export const DEFAULT_SHARE_OPTIONS: ShareOptions = {
  includePhones: false,
  includeNotes: false,
};

export interface NavigationLinks {
  google: string;
  apple: string;
}

/**
 * Where a navigation app should go for a stop: the street address when
 * there is one (more reliable for buildings than a dropped pin), otherwise
 * the stop's coordinates.
 */
export function navigationDestination(stop: RouteSheetStop): string {
  return stop.address && stop.address !== "No address"
    ? stop.address
    : `${stop.latitude},${stop.longitude}`;
}

/** Turn-by-turn links for one stop, in the route's travel mode. */
export function navigationLinks(
  stop: RouteSheetStop,
  type: RouteType,
): NavigationLinks {
  const destination = encodeURIComponent(navigationDestination(stop));
  const googleMode = type === "bike" ? "bicycling" : "walking";
  // Apple Maps has no cycling flag in its URL scheme; it picks a mode.
  const appleMode = type === "bike" ? "" : "&dirflg=w";
  return {
    google: `https://www.google.com/maps/dir/?api=1&destination=${destination}&travelmode=${googleMode}`,
    apple: `https://maps.apple.com/?daddr=${destination}${appleMode}`,
  };
}

/**
 * The sheet with only what this share should carry: phones, contact
 * preference and notes are dropped unless the organizer opted in.
 */
export function minimizeSheet(
  sheet: RouteSheet,
  options: ShareOptions,
): RouteSheet {
  return {
    ...sheet,
    stops: sheet.stops.map((stop) => ({
      ...stop,
      phones: options.includePhones ? stop.phones : [],
      contactMethod: options.includePhones ? stop.contactMethod : undefined,
      notes: options.includeNotes ? stop.notes : undefined,
    })),
  };
}

export function formatSnapshotTime(createdAt: Date): string {
  return createdAt.toLocaleString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function snapshotNotice(createdAt: Date): string {
  return `Snapshot from ${formatSnapshotTime(createdAt)}. It won't update if the plan changes; ask the organizer for a new copy.`;
}

function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

export function summaryLine(sheet: RouteSheet): string {
  return [
    sheet.modeLabel,
    plural(sheet.stopCount, "stop"),
    plural(sheet.bagTotal, "bag"),
    sheet.distanceLabel,
  ]
    .filter(Boolean)
    .join(" · ");
}

function contactLine(stop: RouteSheetStop): string | null {
  const parts = [
    stop.phones.join(" / "),
    stop.contactMethod && CONTACT_LABELS[stop.contactMethod],
  ].filter(Boolean);
  return parts.length ? parts.join(" · ") : null;
}

/** The last leg for walkers bringing a cart back. */
export function returnLine(place: { name: string; address: string }): string {
  return `End: bring the cart back to ${place.name}, ${place.address}`;
}

/** Plain text for a text message or chat; one block per stop. */
export function routeSheetToText(
  sheet: RouteSheet,
  options: ShareOptions,
  createdAt: Date,
): string {
  const s = minimizeSheet(sheet, options);
  const lines = [
    `${s.name} (${summaryLine(s)})`,
    `Start: ${s.start.name}, ${s.start.address}`,
    ...(s.returnTo ? [returnLine(s.returnTo)] : []),
    snapshotNotice(createdAt),
  ];
  for (const stop of s.stops) {
    lines.push("");
    lines.push(
      `${stop.number}. ${stop.address}${stop.unit ? `, ${stop.unit}` : ""}`,
    );
    lines.push(`   ${stop.recipientName} · ${plural(stop.bags, "bag")}`);
    const contact = contactLine(stop);
    if (contact) lines.push(`   ${contact}`);
    if (stop.languages.length) {
      lines.push(`   Speaks: ${stop.languages.join(", ")}`);
    }
    if (stop.deliveryInstructions) {
      lines.push(`   Instructions: ${stop.deliveryInstructions}`);
    }
    if (stop.notes) lines.push(`   Note: ${stop.notes}`);
    lines.push(`   Directions: ${navigationLinks(stop, s.type).google}`);
  }
  return lines.join("\n");
}

const HTML_ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => HTML_ESCAPES[c]);
}

/**
 * A single HTML file a volunteer can open on a phone with no internet
 * needed to read it: inline styles, no scripts, no images, and a content
 * security policy that blocks any network request from the page itself.
 * Only the navigation links go out, and only when tapped.
 */
export function routeSheetToHtml(
  sheet: RouteSheet,
  options: ShareOptions,
  createdAt: Date,
): string {
  const s = minimizeSheet(sheet, options);
  const e = escapeHtml;
  const stops = s.stops
    .map((stop) => {
      const links = navigationLinks(stop, s.type);
      const contact = contactLine(stop);
      const telLinks = stop.phones
        .map((p) => `<a href="tel:${e(p.replace(/[^\d+]/g, ""))}">${e(p)}</a>`)
        .join(" / ");
      return `<li>
<div class="num">${stop.number}</div>
<div class="body">
<p class="addr">${e(stop.address)}${stop.unit ? `<br>${e(stop.unit)}` : ""}</p>
<p>${e(stop.recipientName)} · ${e(plural(stop.bags, "bag"))}</p>
${contact ? `<p>${telLinks}${stop.contactMethod ? ` · ${e(CONTACT_LABELS[stop.contactMethod])}` : ""}</p>` : ""}
${stop.languages.length ? `<p>Speaks: ${e(stop.languages.join(", "))}</p>` : ""}
${stop.deliveryInstructions ? `<p class="instr">${e(stop.deliveryInstructions)}</p>` : ""}
${stop.notes ? `<p class="instr"><b>Note:</b> ${e(stop.notes)}</p>` : ""}
<p class="nav"><a href="${e(links.google)}" rel="noopener noreferrer">Google Maps</a><a href="${e(links.apple)}" rel="noopener noreferrer">Apple Maps</a></p>
</div>
</li>`;
    })
    .join("\n");

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<meta name="referrer" content="no-referrer">
<meta name="robots" content="noindex">
<title>${e(s.name)} route</title>
<style>
body{margin:0;font:16px/1.4 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#111;background:#fff}
main{max-width:40rem;margin:0 auto;padding:16px}
h1{font-size:1.5rem;margin:0 0 4px}
p{margin:2px 0}
.snap{background:#fff7d6;border:1px solid #b08900;border-radius:6px;padding:8px 10px;margin:12px 0;font-size:.9rem}
ol{list-style:none;margin:0;padding:0}
li{display:flex;gap:12px;border-top:1px solid #ccc;padding:12px 0}
.num{flex:none;width:2rem;height:2rem;border-radius:50%;background:#111;color:#fff;display:flex;align-items:center;justify-content:center;font-weight:700}
.body{flex:1;min-width:0;overflow-wrap:anywhere}
.addr{font-weight:700}
.instr{background:#f3f3f3;border-radius:4px;padding:4px 6px;margin-top:4px}
.nav{display:flex;gap:8px;margin-top:8px}
.nav a{flex:1;text-align:center;border:1px solid #111;border-radius:6px;padding:8px;color:#111;text-decoration:none;font-weight:600}
</style>
</head>
<body>
<main>
<h1>${e(s.name)}</h1>
<p>${e(summaryLine(s))}</p>
<p>Start: ${e(s.start.name)}, ${e(s.start.address)}</p>
${s.returnTo ? `<p><b>${e(returnLine(s.returnTo))}</b></p>` : ""}
<p class="snap">${e(snapshotNotice(createdAt))}</p>
<ol>
${stops}
</ol>
</main>
</body>
</html>
`;
}

/** e.g. "walker-3-route-2026-11-29.html"; the name only, no recipient data. */
export function routeFileName(sheet: RouteSheet, createdAt: Date): string {
  const slug =
    sheet.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "route";
  const y = createdAt.getFullYear();
  const m = String(createdAt.getMonth() + 1).padStart(2, "0");
  const d = String(createdAt.getDate()).padStart(2, "0");
  return `${slug}-route-${y}-${m}-${d}.html`;
}

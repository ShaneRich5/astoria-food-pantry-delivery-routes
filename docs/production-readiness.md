# Production readiness audit

Audited December 21, 2026, against `main` at `28caf23`. The pantry is still
collecting coordinator feedback, so this pass covers safety and reliability of
what already exists, not new features.

**Ranks:** **Blocker** = fix before coordinators rely on it with real
recipients. **Should** = fix soon. **Nice** = when there's time.

## How the app holds data

- There is no app login and no server database. Deliveries come from a CSV
  the coordinator imports, and the plan is kept in that browser's
  `localStorage` (`astoria-route-planner`). Nothing is uploaded by the app
  itself.
- Server routes are thin proxies: `/api/geocode` (Geoapify), `/api/route-geometry`
  (OpenRouteService), `/api/static-map` (Geoapify), `/api/sheets/*` (Google
  Sheets with the viewer's own token, hidden behind
  `NEXT_PUBLIC_ENABLE_GOOGLE_SHEETS`) and `/api/local-deliveries` (development
  only; 404 in production).
- Data that leaves the browser: addresses to Geoapify for lookups; stop
  coordinates (no names or phones) to OpenRouteService; viewed map area and IP
  to the OpenStreetMap tile servers; whatever the coordinator chooses to send
  from **Share** (phones are off by default).

## Findings

| #   | Area                              | Finding                                                                                                                                                                                                                                                                                                                                | Rank    | Status                                                                                                                                          |
| --- | --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Access control / keys             | `/api/geocode`, `/api/route-geometry` and `/api/static-map` had no login, origin check or rate limit, so any site or script could spend the Geoapify and ORS quotas through the deployment.                                                                                                                                            | Blocker | Fixed in #98 (cross-site refusal, per-IP limit). The in-memory limit is per server instance; see owner actions.                                 |
| 2   | Privacy                           | Address lookups sent the recipient's address in the URL (`GET /api/geocode?address=…`), which lands in Vercel request logs and browser history.                                                                                                                                                                                        | Blocker | Fixed in #98 (POST body).                                                                                                                       |
| 3   | CI                                | GitHub refuses to start Actions jobs: "recent account payments have failed or your spending limit needs to be increased". Runs started by hand on 2026-12-21 failed before any step. `main`'s last green run was 2026-12-16.                                                                                                           | Blocker | Owner: fix billing or the spending limit under GitHub **Settings › Billing and plans**.                                                         |
| 4   | Committed secrets / personal data | Pinned gitleaks 8.28.0 (checksum verified) over all 97 non-merge commits: no leaks. Every phone number ever added in history is a fictional 555 number; recipient names in fixtures and the CSV template are placeholders. `.env*` and `/data/` are gitignored. Screenshots are documented as fictional; not inspected image by image. | —       | Clean.                                                                                                                                          |
| 5   | Dependencies                      | `npm audit`: one moderate (semver ReDoS, GHSA-rfgr-cjwv-66j6).                                                                                                                                                                                                                                                                         | Should  | Fixed in #100 (lockfile only).                                                                                                                  |
| 6   | Security headers                  | No `X-Frame-Options`/`frame-ancestors`, `nosniff`, `Referrer-Policy` or `Permissions-Policy`.                                                                                                                                                                                                                                          | Should  | Fixed in #99. A full Content-Security-Policy is still open (Nice) and should be tried on a preview first.                                       |
| 7   | Error handling                    | `/api/route-geometry` returned 500 on a malformed body and echoed the upstream error body; geocode echoed upstream messages.                                                                                                                                                                                                           | Should  | Fixed in #98.                                                                                                                                   |
| 8   | Tests                             | CI runs lint, format, type-check and build, but no tests. The 28 Playwright e2e specs run only by hand.                                                                                                                                                                                                                                | Should  | #98/#99 add `npm run test:unit` (23+4 tests) to CI. Running e2e in CI is the owner's call (Actions minutes; CI is push-to-main only since #97). |
| 9   | Data retention on devices         | The full plan, including names, addresses and phone numbers, stays in `localStorage` with no expiry. On a shared or pantry computer, the next user can open it. "Clear everything" exists but only shows when bulk delete is turned on in settings.                                                                                    | Should  | Needs a product decision (an always-visible "Clear this device" control, or expiry); waits on coordinator feedback.                             |
| 10  | Data retention on Vercel          | `geocodeAddress` fetches with `next: { revalidate: 30 days }`, so Geoapify responses (the matched address) are kept in the Vercel Data Cache, keyed by a URL that contains the address and the API key.                                                                                                                                | Should  | Owner decision: keep for quota, or switch to `cache: "no-store"`.                                                                               |
| 11  | Map/geocoding keys                | `ORS_API_KEY` and `GEOAPIFY_API_KEY` are server-only (never `NEXT_PUBLIC_`). Google Sheets uses `NEXT_PUBLIC_GOOGLE_API_KEY`, which is public by design and must be restricted to the Picker API and this site's referrers.                                                                                                            | Should  | Owner: confirm the Google key restriction in Google Cloud. Check that the Geoapify and ORS dashboards have usage alerts.                        |
| 12  | Rate limiting (durable)           | The #98 limit lives in memory per instance.                                                                                                                                                                                                                                                                                            | Should  | Owner: add a Vercel Firewall rate-limit rule for `/api/geocode`, `/api/route-geometry` and `/api/static-map`.                                   |
| 13  | Error monitoring                  | No error reporting. Server errors go only to Vercel runtime logs; `app/global-error.tsx` shows `error.message` to the user.                                                                                                                                                                                                            | Nice    | If added, make sure it never captures recipient data (no request bodies, no `localStorage`).                                                    |
| 14  | Backups                           | The plan exists only in one browser. Clearing site data or switching devices loses it; the imported CSV is the real source of truth.                                                                                                                                                                                                   | Nice    | Document in the guide that the CSV is the backup, or add "Export plan as CSV". Waits on coordinator feedback about how data is managed.         |
| 15  | Preview keys                      | Issue #71: Preview deployments have no `ORS_API_KEY`/`GEOAPIFY_API_KEY`, so reviewers see "Street directions aren't set up".                                                                                                                                                                                                           | Nice    | Owner: set Preview keys or accept the notes.                                                                                                    |
| 16  | Tile usage                        | Public OpenStreetMap tiles are best effort, with no SLA (README).                                                                                                                                                                                                                                                                      | Nice    | Fine at pantry scale; revisit if traffic grows.                                                                                                 |
| 17  | Deployment docs                   | README covers keys, local and Vercel setup, the tile policy and the hidden Sheets feature, but still opens with the create-next-app boilerplate.                                                                                                                                                                                       | Nice    | Trim the boilerplate when the guide work settles.                                                                                               |
| 18  | Phones                            | The planner has a phone layout (see `docs/planner-refresh/after-phone.webp`); share text and the offline HTML file are built for phones, with `tel:` links. Not checked on a real device in this pass.                                                                                                                                 | Nice    | Owner or a coordinator: run one plan end to end on a phone after #98/#99 deploy to a preview.                                                   |

## Checks run in this pass

- `npm ci`, `npm run check`: pass.
- `npm run build`: fails in this sandbox only because Google Fonts is
  unreachable. `next build --webpack` with mocked fonts passes. CI on `main`
  last built green on 2026-12-16.
- `npm audit`: 1 moderate, fixed in #100.
- gitleaks 8.28.0 across history; grep of all added lines for phone numbers
  and recipient names (see finding 4).

## What only the owner can do

1. Fix GitHub Actions billing or the spending limit (finding 3), then re-run
   CI on #98, #99, #100 and this PR.
2. Add a Vercel Firewall rate-limit rule (finding 12) and usage alerts on
   Geoapify and ORS.
3. Confirm the Google browser key restriction (finding 11), if Sheets returns.
4. Decide on Data Cache retention for lookups (finding 10) and, with
   coordinators, on clearing data from shared devices (finding 9).
5. Set Preview keys or close #71.
6. Review the open PR #96 (guide banner removal): ready for review, Vercel
   preview green, CI didn't run because CI no longer runs on PRs.

# Astoria delivery planner

Plan pantry delivery groups from a CSV, review routes, and share or print volunteer instructions. Open `/guide` for the volunteer guide.

## Getting started

Use the Node version in `.nvmrc`, run `npm ci`, then `npm run dev` and open http://localhost:3000. Copy `.env.example` to `.env.local` to configure optional services; never commit real keys or delivery records.

## Development

| Command                               | What it does                                              |
| ------------------------------------- | --------------------------------------------------------- |
| `npm run dev`                         | Start the dev server                                      |
| `npm run check`                       | ESLint, Prettier check and type-check. Run before pushing |
| `npm run lint:fix` / `npm run format` | Auto-fix lint issues / format every file                  |
| `npm run build`                       | Production build (CI runs this too)                       |
| `npm run test:unit`                   | Unit tests for API routes; no browser or server needed    |

`npm install` sets up two git hooks via husky:

- **pre-commit**: lint-staged runs ESLint and Prettier on staged files, then type-checks if any TypeScript changed.
- **commit-msg**: commitlint enforces [Conventional Commits](https://www.conventionalcommits.org/) (`feat: …`, `fix: …`, `chore: …`).

CI ([.github/workflows/ci.yml](.github/workflows/ci.yml)) runs lint, format check, type-check, unit tests and build on pushes to `main` or manual dispatch. Pull requests do not trigger it. Browser tests run separately with `npm run test:e2e`; no percentage coverage report is configured.

Component files under `components/` are kebab-case (`route-card.tsx`). See [AGENTS.md](AGENTS.md) for project conventions.

## Delivery data

Deliveries come from a CSV file: **Import deliveries › Download template** gives
a CSV with every column the importer reads and one example row, which can be
filled in and imported back with **Add from CSV** or **Replace with CSV**.
Name and Address are required; provide both Latitude and Longitude or leave both
blank to look up the address. Invalid or unplaced rows are skipped and reported.
Until something is imported, the app shows sample deliveries.

Open **Help** in the planner to take or replay the guided tour, read the
public guide at `/guide` or copy its link. The tour highlights the controls
without changing the plan. The guide’s **Take a tour** link opens `/#tour`
once. Reloading the planner leaves the tour closed.

The screenshots in `public/guide/` use fictional deliveries and simplified
street maps. When a screen in the guide changes, check the tour steps in
`lib/onboarding/overview-steps.ts`, start the planner with `npm run dev` and
regenerate the screenshots with the following command.

```bash
npx playwright test -c e2e/screenshots/playwright.config.ts guide --project desktop
```

Loading from and saving to a Google Sheet is built but hidden while the pantry
decides how delivery data is managed. Set `NEXT_PUBLIC_ENABLE_GOOGLE_SHEETS=true`
to show it again; see [docs/google-sheets.md](docs/google-sheets.md) for the
sheet format and the one-time Google Cloud setup.

## Data handling and shared devices

There is no app login or server database for plans. The browser stores the plan,
including names, addresses, phone numbers and assignments, in localStorage under
`astoria-route-planner`, without automatic expiry. Other users of the same browser
profile can reopen it. Use a trusted device and a separate browser profile.

Keep the original CSV securely: it can restore delivery records, but does not back
up later assignments or edits. Printed sheets, shared text and downloaded HTML are
snapshots, not a restorable plan backup. Retain and dispose of these copies under
the pantry's agreed procedure.

For a complete device reset, close all planner tabs and clear this site's stored
data using the browser's site settings before another person uses the profile.
This removes the local plan and preferences; reopening an empty planner shows
sample data. It does not delete downloaded files, printouts, messages, Google
Sheets, provider caches or copies on another device. The in-app **Clear everything**
control is available under Test data after enabling **Show bulk delete** in map
settings; it is undoable until reload and is not a browser-data erasure tool.
Confirm backup needs before clearing data.

Address lookup sends addresses through the server to Geoapify. Its server fetch
currently caches results for 30 days; a no-store browser response does not remove
that server cache. Street directions send ordered coordinates and travel mode to
OpenRouteService. Legacy static map sheets send map coordinates to Geoapify.
Sharing sends the selected snapshot through the coordinator's chosen channel;
phone inclusion is off by default. Optional Sheets uses the viewer's Google
credentials. Development-only local delivery loading is unavailable in production.

## Deployment and operations

Deploy with the configured Node version and `npm run build`. Set server-only
`ORS_API_KEY` for directions and `GEOAPIFY_API_KEY` for address lookup and legacy
static maps. Configure local, Preview and Production environments separately and
redeploy after changes. Missing keys leave the related feature unavailable;
reviewers should know which services are enabled. Keep Sheets hidden unless its
setup and browser-key restrictions in [the Sheets guide](docs/google-sheets.md)
have been verified.

Before release, run `npm run check`, `npm run test:unit`, `npm run build` and the
relevant browser tests. On the deployed preview, use fictional records to verify
address lookup, address-only CSV import, directions, sharing and both print views.
Check phone layout, phone links and downloaded HTML on a physical device as well.
Do not put recipient records or keys in screenshots, logs or issue reports.

The API origin checks and in-memory per-IP limits are safeguards, not user
authentication or a deployment-wide quota cap. Counts are separate per server
instance. Review provider usage alerts and available deployment-level controls
with the owner; choose limits around coordinator imports and shared networks.
Review lookup-cache retention and shared-device procedures with coordinators
before relying on them for sensitive records. Inspect deployment runtime logs for
failures without copying recipient data. If adding error monitoring, exclude
request bodies, saved plans and recipient details. Try a full Content Security
Policy on a preview before enforcing it, checking maps, printing and Sheets.

## Interactive basemap and privacy

The planner uses standard color OpenStreetMap tiles at
`https://tile.openstreetmap.org/{z}/{x}/{y}.png`, without a grayscale filter,
API key, subscription or new map provider. Policy and licensing were checked
on December 7, 2026:

- [Tile usage policy](https://operations.osmfoundation.org/policies/tiles/):
  donation-funded, best-effort service with no SLA; access may be blocked for
  excessive traffic. Suitable only while this small interactive planner stays
  within that policy, not an unlimited free hosting commitment.
- [Copyright and license](https://www.openstreetmap.org/copyright): map data is
  ODbL. Visible linked OpenStreetMap contributors attribution remains on the map.
- Browser requests retain the browser User-Agent, origin-only cross-origin
  Referer and normal HTTP caching. Tiles load after panning settles, with no
  extra off-screen buffer and no zoom requests beyond the native level 19.
  Do not add bulk downloads, offline tile storage, prefetch, cache bypasses or
  automated pan/zoom against public tile servers. Automated tests stub tiles.
- Tile URLs contain only zoom and tile coordinates, never names, phone numbers,
  instructions or delivery IDs. OSM still receives the viewer's IP, browser
  metadata, application origin and viewed geographic area. Pins and delivery
  records are drawn locally and are not sent to the tile server. This is not
  a claim that all app features are offline: existing opt-in sharing, address
  lookup, street directions and static map printing retain their own data flows.
  If disclosing the viewed area is unacceptable, use an approved self-hosted
  basemap instead. Review hosting if traffic grows.
- This changes only the interactive basemap. Geoapify static print maps and
  ORS street directions still require their existing server configuration.

The optional **Suggest groups** tool retains its stop-count balancing targets
as planning heuristics (issue #69). They do not validate carrying capacity,
warn about capacity, or restrict manual groups. Existing manual assignments
and locked groups remain intact; all suggested groups can be edited.

## Enable street-following directions

Create an OpenRouteService API key in your [HeiGIT account](https://account.heigit.org/).
The planner calls `https://api.heigit.org/openrouteservice/v2/directions` from
its server; walking, bicycle and driving profiles use the same key. The
[official migration notice](https://ask.openrouteservice.org/t/deprecating-api-openrouteservice-org-in-favour-of-api-heigit-org/7912)
confirms the new service path and that existing API keys work with it.

For the local `http://localhost:3000` preview:

1. Copy `.env.example` to `.env.local` in the repository root (beside `package.json`),
   or add the variable to an existing `.env.local` without replacing other settings.
2. Set `ORS_API_KEY=your-key-here` with your actual key.
3. Restart `npm run dev`, refresh the planner and use **Try again** on any group
   whose earlier directions request failed.

For the hosted Vercel site:

1. Open the **astoria-food-pantry-delivery-routes** project's **Settings → Environment Variables**.
2. Add `ORS_API_KEY` with the key as its value and select **Preview** for PR previews.
   Select **Production** as well when preparing the live site to use it.
3. Redeploy the relevant environment. Saving a variable does not update an existing
   deployment. Refresh the planner and retry any failed group directions.

A key set in Vercel does not automatically reach `npm run dev` on your computer;
local settings and hosted settings are separate. Vercel's Development environment
can be pulled with its CLI, but this local preview reads `.env.local` directly.
See [Vercel's environment variable guide](https://vercel.com/docs/environment-variables/managing-environment-variables).

Keep the key server-side: never use a `NEXT_PUBLIC_` prefix, commit `.env.local`, or
paste the key into chat or a PR. The repository ignores `.env.local`. Street routing
sends only ordered stop coordinates and a travel profile to HeiGIT, not recipient
names, phone numbers or notes. Map tiles remain a separate service.

The primary **Print** view (`/print/routes`) includes a read-only map above each
route's stop list: P marks the pantry and numbered pins match table rows. It
reuses the planner's OSM browser tiles and saved street geometry, so no Geoapify
key or additional routing request is needed. Missing/stale geometry is explicitly
shown as a dashed straight-line guide. Attribution includes a printable copyright
URL. Wait for the maps before using Print; if tiles fail or time out, the route
and stop list remain printable with an incomplete-map note. The separate legacy
landscape **Map sheets** view (`/print`) still uses Geoapify as described above.

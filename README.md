This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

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

CI ([.github/workflows/ci.yml](.github/workflows/ci.yml)) runs lint, format check, type-check and build on every pull request and every push to `main`.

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

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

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

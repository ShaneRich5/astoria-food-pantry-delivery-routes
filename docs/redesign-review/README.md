# Redesign review: before and after (#50)

This review compares the map-first redesign (#43–#49, plus #61) with the
old design kept on `backup/pre-map-first-redesign`. It walks the organizer's
workflow step by step and checks #50's acceptance criteria.

- **Before:** `backup/pre-map-first-redesign` (c9daac0), run unchanged from
  a separate git worktree.
- **After:** branch `test/50-usability-review`: #61 plus the fixes listed
  under [Fixes made in this review](#fixes-made-in-this-review).
- **Data:** one fictional fixture for both,
  [`e2e/fixtures/review-plan.ts`](../../e2e/fixtures/review-plan.ts). It has 11
  deliveries around the pantry (one walking-sized cluster, two households at
  one address, three stops to the south-east, two too far to walk), plus 3
  more that arrive by CSV import. Every name, address and phone number is
  made up.
- **Screens:** desktop 1440×900, and phone 390×844 (touch, device scale 2).

## How the screenshots are made

[`e2e/screenshots/before-after.screenshots.ts`](../../e2e/screenshots/before-after.screenshots.ts)
runs the same workflow against both versions and writes
`screenshots/<desktop|mobile>/<step>-<before|after>.png`. It isn't part of
`npm run test:e2e`, because it needs both versions running at once.

```sh
# The old design, on port 3001, from its own worktree
git worktree add ../afp-before origin/backup/pre-map-first-redesign --detach
(cd ../afp-before && npm ci && npx next dev -p 3001)

# This branch, on port 3000
npm run dev

# Both flows, desktop and phone
npx playwright test -c e2e/screenshots/playwright.config.ts
```

`BEFORE_URL` and `AFTER_URL` override the two addresses. Some things are
held fixed so that runs are comparable and repeatable:

- Map tiles are replaced with a blank tile, so the capture machine doesn't
  need internet access.
- The routing, address lookup and static map APIs answer as they do
  without API keys.
- The dev-only `data/deliveries.local.json` is ignored.
- The clock is fixed, which keeps the "Printed" and "Snapshot from" dates
  the same.

The yellow "Street directions aren't set up" note on the group cards comes
from running without a routing key. With `ORS_API_KEY` set, groups show
street routes instead.

## Side by side: desktop (1440×900)

| Step                           | Before                                                                  | After                                                                         | What changed                                                                                                                                                                                                                                                                                                                                    |
| ------------------------------ | ----------------------------------------------------------------------- | ----------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. First load                  | <img src="screenshots/desktop/01-first-load-before.png" width="420">    | <img src="screenshots/desktop/01-first-load-after.png" width="420">           | **Before:** the side panel leads with Import, then Settings with radius numbers and three grouping algorithms to choose from. **After:** the map comes first, with counts (Deliveries / In a group / Not in a group), **Add delivery**, **Create group** and a short hint. Walking and bicycle rings are on, with a legend.                     |
| 2. Import a CSV (3 deliveries) | <img src="screenshots/desktop/02-import-before.png" width="420">        | <img src="screenshots/desktop/02-import-after.png" width="420">               | Both add to the list without grouping anything. **After:** import is in the folded-away **More tools** section ([#64](https://github.com/ShaneRich5/astoria-food-pantry-delivery-routes/issues/64)). Both still need latitude and longitude for every row ([#66](https://github.com/ShaneRich5/astoria-food-pantry-delivery-routes/issues/66)). |
| 3. Pick four deliveries        | <img src="screenshots/desktop/03-select-before.png" width="420">        | <img src="screenshots/desktop/03-select-after.png" width="420">               | **Before:** tick list rows, or Shift+drag a rectangle; the bar offers "Move to: New walk group". **After:** **Select → Tap pins** (also Draw around, Box, Shape). Picked pins ring yellow. The bar says "4 deliveries picked · 4 bags" and offers **Create group**.                                                                             |
| 4a. Name the group             | —                                                                       | <img src="screenshots/desktop/04a-create-group-dialog-after.png" width="420"> | New: name, travel mode (Walking / Cart / Bicycle / Car) and color, in one dialog.                                                                                                                                                                                                                                                               |
| 4. Two groups made             | <img src="screenshots/desktop/04-group-created-before.png" width="420"> | <img src="screenshots/desktop/04-group-created-after.png" width="420">        | **After:** the bicycle group is made the other way round: **Create group** first, then tap its pins in. Cards show "Bicycle · 2 stops · 3 bags" (bag counts are new). **Before:** the panel says "Bike routes are limited to 2 bags", and a bike route with more than 2 stops is marked "(max 2)".                                              |
| 5. Tap-edit: add one pin       | <img src="screenshots/desktop/05-tap-edit-before.png" width="420">      | <img src="screenshots/desktop/05-tap-edit-after.png" width="420">             | **Before:** "+ Add from map", then click pins (added at the end). **After:** **Edit pins**. A banner says what a tap does and has its own Undo / Done. The pin goes where it fits on the way, and the status now says so: "Added Gus Example to Walker 1 as stop 1".                                                                            |
| 6. Undo                        | <img src="screenshots/desktop/06-undo-before.png" width="420">          | <img src="screenshots/desktop/06-undo-after.png" width="420">                 | Both undo the tap. **After:** "Undid the last change.", and the totals update at once.                                                                                                                                                                                                                                                          |
| 7. Distance rings              | <img src="screenshots/desktop/07-rings-before.png" width="420">         | <img src="screenshots/desktop/07-rings-after.png" width="420">                | **Before:** "Show bike radius on map" checkbox in Settings; "Walk radius" drives the grouping algorithm. **After:** a **Distance rings** panel on the map: "They're only a guide: they don't change any group". Each ring has ±, a recommended distance, and no driving default.                                                                |
| 8. Print                       | <img src="screenshots/desktop/08-print-before.png" width="420">         | <img src="screenshots/desktop/08-print-after.png" width="420">                | **Before:** landscape map sheets, which need a Geoapify key ("Map unavailable (not configured)" without one). **After:** `/print/routes`, US Letter route sheets: numbered stops, address, recipient, instructions, a Done box and bag totals. Map sheets are still one link away.                                                              |
| 9. Share                       | <img src="screenshots/desktop/09-share-before.png" width="420">         | <img src="screenshots/desktop/09-share-after.png" width="420">                | **Before:** no share view (404). **After:** `/share`. Pick one route and see "What the volunteer will see": a snapshot, phone numbers and notes off unless ticked, and **Copy as text** / **Save route file**.                                                                                                                                  |

## Side by side: phone (390×844)

| Step               | Before                                                                 | After                                                                        |
| ------------------ | ---------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| 1. First load      | <img src="screenshots/mobile/01-first-load-before.png" width="240">    | <img src="screenshots/mobile/01-first-load-after.png" width="240">           |
| 2. Import          | <img src="screenshots/mobile/02-import-before.png" width="240">        | <img src="screenshots/mobile/02-import-after.png" width="240">               |
| 3. Pick four       | <img src="screenshots/mobile/03-select-before.png" width="240">        | <img src="screenshots/mobile/03-select-after.png" width="240">               |
| 4a. Name the group | —                                                                      | <img src="screenshots/mobile/04a-create-group-dialog-after.png" width="240"> |
| 4. Two groups made | <img src="screenshots/mobile/04-group-created-before.png" width="240"> | <img src="screenshots/mobile/04-group-created-after.png" width="240">        |
| 5. Tap-edit        | <img src="screenshots/mobile/05-tap-edit-before.png" width="240">      | <img src="screenshots/mobile/05-tap-edit-after.png" width="240">             |
| 6. Undo            | <img src="screenshots/mobile/06-undo-before.png" width="240">          | <img src="screenshots/mobile/06-undo-after.png" width="240">                 |
| 7. Distance rings  | <img src="screenshots/mobile/07-rings-before.png" width="240">         | <img src="screenshots/mobile/07-rings-after.png" width="240">                |
| 8. Print           | <img src="screenshots/mobile/08-print-before.png" width="240">         | <img src="screenshots/mobile/08-print-after.png" width="240">                |
| 9. Share           | <img src="screenshots/mobile/09-share-before.png" width="240">         | <img src="screenshots/mobile/09-share-after.png" width="240">                |

On a phone the old design opens on the Import and Settings panels; the map
is several screens down, under the lists. The redesign opens on the map,
with the main actions right under it.

## The organizer's workflow, step by step

Each step below was walked in the redesign on desktop and on an emulated
phone. ✅ means it worked without needing to know how the planner works
inside. ⚠️ marks things that confused, needed technical knowledge or got
in the way.

1. **Import.** ✅ Importing adds deliveries as "Not in a group". Nothing
   is grouped behind the organizer's back, and Undo takes the import back.
   - ⚠️ Import is folded away under **More tools**. The first-visit hint
     used to say "import a CSV" with nothing on screen to import with; it
     now says where to look (fixed here). A visible Import button is
     [#64](https://github.com/ShaneRich5/astoria-food-pantry-delivery-routes/issues/64).
   - ⚠️ Every CSV row needs latitude and longitude. A list with addresses
     only is skipped row by row. That's technical knowledge the organizer
     shouldn't need
     ([#66](https://github.com/ShaneRich5/astoria-food-pantry-delivery-routes/issues/66)).
2. **Select.** ✅ **Select** opens four plainly named ways: Tap pins, Draw
   around, Box, Shape. A one-line hint says what to do, picked pins ring
   yellow, and the bar counts deliveries and bags. Escape or **Clear**
   lets go. Drawing works with a finger (tested).
   - ⚠️ On a phone the bar and the toolbar overlapped, so "Done selecting"
     covered the count (fixed here: on phones the bars sit below the
     toolbar). They now cover part of the map's middle instead
     ([#62](https://github.com/ShaneRich5/astoria-food-pantry-delivery-routes/issues/62)).
   - ⚠️ At the opening zoom, stops a block apart draw as overlapping pins,
     and a tap can land on the neighbour. Zooming in helps, but the map
     doesn't open fitted to the deliveries
     ([#65](https://github.com/ShaneRich5/astoria-food-pantry-delivery-routes/issues/65)).
3. **Group.** ✅ **Create group** from the picked bar, or **Create group**
   first and then tap pins. Either way it's one dialog: a suggested name
   ("Walker 1", "Biker 1"), Walking / Cart / Bicycle / Car, and a color.
   Cards show "Walking · 4 stops · 4 bags". There are no limits or
   warnings.
   - ⚠️ After **Create group** from picked pins, the Select tool stays on,
     so the next tap on a pin picks it instead of opening it
     ([#63](https://github.com/ShaneRich5/astoria-food-pantry-delivery-routes/issues/63)).
4. **Tap-edit.** ✅ **Edit pins** highlights the group. The banner explains
   that a tap adds, a member's tap removes, another group's pin moves over,
   and locked groups stay put. Totals change on every tap, with a status
   line for each.
   - ⚠️ A tapped pin goes where it fits on the way, not at the end, while
     the card's hint says "Drag a delivery here to add it at the end". The
     status now names the stop number (fixed here).
   - ⚠️ On a phone the three-sentence help wrapped to five lines over the
     map. Phones now get one line (fixed here).
5. **Undo.** ✅ Undo is in the header and in the editing banner. It covers
   taps, bulk moves, group creation and imports, and says "Undid the last
   change." Redo works too.
6. **Order stops (optional).** ✅ **Suggest stop order** changes only that
   group's order and says "Who's in it didn't change" (or that it's
   already in the shortest order found). Arrows and dragging reorder by
   hand.
   - ⚠️ Group cards say "~0.4 mi straight line" and, without a routing
     key, show a yellow "Street directions aren't set up on this server
     yet" note. The wording is plain, but the note shows on every group if
     the preview has no key (see [Decisions for the owner](#decisions-for-the-owner)).
7. **Share.** ✅ **Share** opens one route at a time with a preview of
   exactly what the volunteer sees. It says plainly that this is a
   snapshot ("It won't update if the plan changes"). Phone numbers and
   notes stay out unless ticked, and nothing goes in the URL but the
   route's id.
8. **Print.** ✅ **Print** shows every route, one per page (or pick one),
   on US Letter. Stops are numbered in the planner's order, with
   addresses, recipients, instructions and bag totals.
   - ⚠️ Minor wording mismatch: print and share say "Walk" and "Bike",
     while the planner says "Walking" and "Bicycle".

Things that needed technical knowledge in the old design and no longer do:

- Choosing a grouping algorithm ("Nearest neighbors", "Balanced clusters",
  "Pie slices").
- The Generate / Recompute Routes button that regrouped everything.
- Walk and bike radii that decided who walks.
- Bike capacity hints ("max 2").

**Suggest groups** still exists, but only as an optional tool under More
tools, and it never changes an existing group.

## Acceptance criteria (#50)

| Criterion                                                                                                                                                                              | Result                            | Evidence                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A nontechnical organizer can import, select, group, tap-edit, undo, share and print without needing to understand algorithms.                                                          | **Pass**, with follow-ups #62–#66 | The walkthrough above. `e2e/organizer-workflow.spec.ts` "import, pick, group, tap-edit, undo, share and print, start to finish" runs the whole day in plain-language controls. Nothing in it asks for an algorithm, radius or capacity.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Verify mouse/touch behavior, overlapping pins, saved-plan compatibility, route ordering and print/share outputs.                                                                       | **Pass**                          | **Touch:** "on a phone, by touch" uses real taps (`hasTouch`) and a loop drawn with a finger through Chromium's touch input. **Overlapping pins:** "deliveries at the same address (#21)" covers one pin, picking and moving both by a tap, each still listed and movable on its own, and both on the print sheet. **Saved plans:** "a plan saved by the old design" loads a save captured from the old app (`e2e/fixtures/old-design-save.json`, with a locked group, a hand-ordered route and typed-in distances) without loss. **Ordering:** the workflow test checks that Suggest stop order keeps membership; `grouping-vs-ordering.spec.ts` covers the rest. **Print/share:** the workflow test checks that both show the current members in the planner's order with the right bag totals. |
| No capacity warnings or automatic assignment in the default workflow.                                                                                                                  | **Pass**                          | The workflow test checks for no "capacity / too many / over the limit / max N" text. `workspace.spec.ts`: a first visit groups nothing, and groups take any number of stops. `grouping-vs-ordering.spec.ts`: import leaves every group as it was. The old design's "Bike routes are limited to 2 bags" note and "(max 2)" marker are gone (screenshot 4).                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Build/lint/tests pass or remaining failures are documented; compare screenshots from baseline and redesign with the same fictional fixture.                                            | **Pass**                          | `npm run check` and `npm run build` pass. All 81 e2e tests pass, including in the conditions that failed on the owner's PC (see below). Screenshots above, from one fixture.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Preview reviewed before any production deployment. Optional recurring plans, extra analytics, new authentication and sophisticated boundaries are deferred unless separately approved. | **Waiting on the owner**          | Nothing was deployed to production. The Vercel preview on this PR is the review preview. None of the deferred features were added. #48's privacy review of sharing is still open.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |

## The `workspace.spec.ts` failures on the owner's PC

Three tests failed on the owner's Windows machine and passed in the cloud:
"a plan saved by an earlier version loads as it was", "a first visit
shows every delivery, none of them grouped" and "totals update as soon as
a delivery changes group".

The cause was local data, not the keys or timing. In development,
`/api/local-deliveries` serves the gitignored `data/deliveries.local.json`
when it exists (#21's audit used one with real deliveries). The planner
then loads those instead of the sample data, and it discards any plan
saved against the sample set, which is what the tests seed. Same-address
pairs in real data also merge pins, so pin counts differ. With
`ORS_API_KEY` and `GEOAPIFY_API_KEY` set, directions and address lookups
also become real network calls, slower and changeable.

I reproduced this here with a fictional 21-delivery
`data/deliveries.local.json` (one same-address pair) and dummy keys.
Before the fix, 16 tests failed: the first two above, and 14 others that
seed a plan or count pins. The third passed with my file. It suggests
groups and then expects exactly one delivery left out of them, so it
depends on what's in the real file. After the fix, the whole suite passes
twice over in those conditions.

The fix is an auto fixture in
[`e2e/fixtures/test.ts`](../../e2e/fixtures/test.ts) that every spec now
imports. It answers `/api/local-deliveries`, `/api/route-geometry`,
`/api/geocode` and `/api/static-map` the way a fresh checkout without keys
does. Tests that need a particular answer still route it themselves.
Three timing flakes found on the way are fixed too: a pin count read
before the pins drew, a polyline count read the same way, and clicks on a
pin that a neighbouring pin can cover.

## Fixes made in this review

Each is its own commit.

- **Phones: the picked bar, editing banner and hint no longer run under
  the map toolbar.** They overlapped "Done selecting". On phones they now
  sit below the toolbar at full width; wider screens keep clear of its
  widest button.
- **Phones: the Edit pins banner is one line** ("Tap a pin to add it or
  take it out."). Wider screens keep the full explanation.
- **"Added Gus Example to Walker 1 as stop 1."** A tapped pin goes where
  it fits on the way, so the status says which stop it became (also for a
  pin moved from another group).
- **The first-visit hint says where import is:** "to use your own, import
  a CSV under More tools".

## Follow-ups (opened as issues)

- [#62](https://github.com/ShaneRich5/astoria-food-pantry-delivery-routes/issues/62):
  Phones: the picked and editing bars cover the middle of the map.
- [#63](https://github.com/ShaneRich5/astoria-food-pantry-delivery-routes/issues/63):
  The Select tool stays on after Create group and comes back after Edit
  pins.
- [#64](https://github.com/ShaneRich5/astoria-food-pantry-delivery-routes/issues/64):
  Import is hidden under More tools.
- [#65](https://github.com/ShaneRich5/astoria-food-pantry-delivery-routes/issues/65):
  The map opens at a fixed zoom where nearby pins overlap and taps hit the
  wrong one.
- [#66](https://github.com/ShaneRich5/astoria-food-pantry-delivery-routes/issues/66):
  CSV import needs latitude and longitude for every row.

## Decisions for the owner

- **Preview keys.** If the Vercel preview has no `ORS_API_KEY`, every group
  shows "Street directions aren't set up on this server yet". Without
  `GEOAPIFY_API_KEY`, map print sheets show "Map unavailable". Either set
  the keys on Preview, or tell reviewers to expect these notes.
- **Sharing privacy (#48).** The share view sends a snapshot as text or a
  file and puts only the route id in the URL. #48 asks for a privacy
  review before production; that is still open.
- **"Walk"/"Bike" vs "Walking"/"Bicycle".** Print and share use the short
  words and the planner the long ones. Pick one if it matters to
  volunteers.

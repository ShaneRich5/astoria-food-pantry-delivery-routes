# Google Sheets: loading and saving routes

The planner opens a delivery sheet that pantry staff keep in Google Sheets,
shows the routes it already holds, and saves planned routes back to it. The
first half of this page is for whoever maintains the sheet and plans routes.
The second half is the one-time setup, for whoever deploys the app.

## Sheet format

Use one tab per plan, with a header row and then one row per stop. The
quickest start is the [template](google-sheets-template.csv): in Google
Sheets, choose **File → Import → Upload**.

| Column                | Required | Example                             | What it's for                                                                                                                                                          |
| --------------------- | -------- | ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Name                  | Yes      | `Maria Garcia`                      | The recipient or household, as couriers should see it.                                                                                                                 |
| Address               | Yes      | `23-10 31st St, Astoria, NY 11105`  | The street address with ZIP code.                                                                                                                                      |
| Route                 | No       | `Walker 3`                          | The route the household is on. `Walker N` and `Biker N` routes open as planner routes. Others, like `Driver 1`, open as unassigned and keep their route when you save. |
| Stop                  | No       | `2`                                 | The household's place on its route. Gaps are fine.                                                                                                                     |
| Unit                  | No       | `Apt 4B`, `Basement`                | Printed under the address.                                                                                                                                             |
| Phone 1, Phone 2      | No       | `718-555-0101`                      |                                                                                                                                                                        |
| Call or Text?         | No       | `Call`, `Text`, `Either`, `Unknown` | How the recipient prefers to be reached.                                                                                                                               |
| Languages             | No       | `English, Greek`                    | So a volunteer who speaks it can take that route.                                                                                                                      |
| Delivery Instructions | No       | `Ring bell twice`                   | Shown to the courier on the route sheet.                                                                                                                               |
| Notes                 | No       | `Prefers halal items`               | Anything else staff should know.                                                                                                                                       |
| Backup for …          | No       | `Yes`                               | Marks a second copy of a household on a backup route. The planner shows each household once, on its main route, and saves backup rows unchanged.                       |
| ID                    | No       | `AFP-014`                           | A code that stays with the household. Without it, a household is known by its row number.                                                                              |
| Active                | No       | checkbox                            | Untick to skip a household this week without deleting its row. A blank cell counts as active.                                                                          |
| Latitude, Longitude   | No       | `40.7671`, `-73.9112`               | Leave blank and the app looks the address up. Fill in both only to pin a household the lookup places wrong.                                                            |

Some flexibility is built in:

- Column order doesn't matter, and other columns are fine: the planner leaves
  them alone and saves them back as they were.
- Header names ignore case, spaces and punctuation, and accept common
  alternatives: `Phone` for Phone 1, `Language` for Languages,
  `Contact Method` for Call or Text?, `Recipient` for Name, `Lat`/`Lng` for
  the coordinates.
- Blank rows are ignored.

When a row can't be used, it's skipped and listed by row number in the
**Sheet needs attention** panel, so nobody silently drops off the plan. Saving
copies skipped rows back unchanged. A row is skipped if it:

- is missing a name or an address
- repeats another row's ID
- has only one of Latitude or Longitude filled in
- has an address the lookup can't find

Rows whose address only matched approximately are still loaded, but flagged for
a second look.

## Opening a sheet

Paste the sheet's link (from the address bar, on the tab you want) under
**Google Sheet**, or choose **Choose from Drive**. The planner asks you to sign
in with Google. The first time you open a sheet, Google's file picker also
appears, showing just that sheet: select it. That's how you let the planner
see that one sheet; it can't see anything else in your Drive.

Once a sheet is open, the address bar shows a planner link such as
`/?sheet=1byADb…&tab=691172268`, and **Copy planner link** copies it. Send it to
anyone else planning routes. When they open it, they sign in and pick the sheet
the same way. If their Google account doesn't have access to the sheet, it
won't appear in the picker and the planner can't open it, so share the sheet
with them in Google Sheets first.

The plan is saved in your browser as you work, so reopening the planner doesn't
re-read the sheet. To pick up edits made in Google Sheets, click **Reload from
Sheets**. That replaces your routes with the ones in the sheet.

Addresses without coordinates are looked up with Geoapify, using the same
`GEOAPIFY_API_KEY` as the printed route maps. Only matches within about 9 miles
of the pantry count. Lookups are cached for 30 days, so after the first load
only new or edited addresses use the free-tier quota. The first load of a long
sheet takes a while, at roughly 4 addresses a second.

## Saving routes

**Save to Sheets** writes the plan in the sheet's own columns, route by route
in stop order, with the Route and Stop columns filled in. Each household keeps
its row's other cells. Households on driver routes keep their route, other
unassigned households are saved with no route, and skipped and backup rows are
copied as they were. You choose where it goes:

- **Save to a new tab** (recommended). Adds a tab such as `Routes Oct 24` to the
  same spreadsheet, so it's shared with the same people, and leaves the original
  tab alone. The planner then works from the new tab, so saving again can
  overwrite it.
- **Overwrite the tab**. Replaces the tab's rows with the plan. If anyone edited
  the tab in Google Sheets since you loaded it, the save stops rather than
  losing their edits: save to a new tab instead, or reload. Cell colors and
  comments stay where they are rather than moving with their rows. **File →
  Version history** in Google Sheets brings back the old rows if needed.

## One-time setup

The planner has no login of its own. Each person signs in with their own Google
account, and the planner reads and writes sheets as them, with the
`drive.file` permission. That permission only covers sheets a person picks in
the file picker and tabs the planner creates. Google treats it as
non-sensitive, so the app needs no Google review. Who can see a plan is decided
by who the sheet is shared with in Google Sheets.

### Steps

1. In the [Google Cloud Console](https://console.cloud.google.com/), create or
   pick a project. Under **APIs & Services → Library**, enable the **Google
   Sheets API** and the **Google Picker API**.
2. Under **Google Auth Platform**, set up the consent screen: choose
   **External**, give the app a name and support email, and under **Data
   Access** add the scope `https://www.googleapis.com/auth/drive.file`. Under
   **Audience**, choose **Publish app** to put it in production. While it's in
   testing, only the test users listed there can sign in.
3. Under **Clients**, create an OAuth client of type **Web application**. Under
   **Authorized JavaScript origins**, add `http://localhost:3000` and the
   production URL (for example `https://routes.example.org`). No redirect URIs
   are needed. Google doesn't accept wildcards, so a preview deployment can only
   sign in if its exact URL is added too.
4. Under **APIs & Services → Credentials**, create an **API key**. Restrict it to
   **Websites** (`http://localhost:3000/*` and the production URL with `/*`) and
   to the **Google Picker API**.
5. Set these environment variables: in `.env.local` for local development, and
   under **Project → Settings → Environment Variables** on Vercel. They're built
   into the page, so redeploy after changing them.

   | Variable                            | Value                                                                   |
   | ----------------------------------- | ----------------------------------------------------------------------- |
   | `NEXT_PUBLIC_GOOGLE_CLIENT_ID`      | The OAuth client ID from step 3 (ends in `.apps.googleusercontent.com`) |
   | `NEXT_PUBLIC_GOOGLE_API_KEY`        | The API key from step 4                                                 |
   | `NEXT_PUBLIC_GOOGLE_PROJECT_NUMBER` | The project **number** (not ID), on the Cloud Console dashboard         |

   None of these are secrets: they identify the app to Google, and every request
   still needs a signed-in person's own access.

6. Restart the dev server, or redeploy. The **Google Sheet** panel should now
   offer **Open sheet** and **Choose from Drive**.

### Troubleshooting

| Problem                                                     | Fix                                                                                                                          |
| ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| The panel says Google sign-in isn't set up                  | Set all three variables, then restart or redeploy (step 5).                                                                  |
| Google shows "Error 400: redirect_uri_mismatch" or "origin" | Add the site's exact URL to the OAuth client's JavaScript origins (step 3).                                                  |
| Google says the app is in testing or access is blocked      | Publish the app, or add the person as a test user (step 2).                                                                  |
| "Couldn't open Google sign-in"                              | Allow pop-ups for the site, then click again.                                                                                |
| The picker is blank or says the API key is invalid          | Enable the Google Picker API (step 1) and check the API key's website and API restrictions (step 4).                         |
| The sheet doesn't appear in the picker                      | The signed-in Google account doesn't have access. Share the sheet with it.                                                   |
| "The Google Sheets API isn't enabled"                       | Enable it in the same project as the OAuth client (step 1).                                                                  |
| "The header row needs a Name … column"                      | Make sure row 1 holds the column headers.                                                                                    |
| "… was edited in Google Sheets after you loaded it"         | Someone changed the tab since you loaded it. Save to a new tab, or reload to pick up their edits (your routes are replaced). |

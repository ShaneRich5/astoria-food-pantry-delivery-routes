# Loading deliveries from Google Sheets

The planner reads its delivery list from a Google Sheet that pantry staff keep
up to date. The first half of this page is the sheet format, for whoever
maintains the list. The second half is the one-time setup, for whoever deploys
the app.

## Sheet format

Use one tab named **Deliveries**, with a header row and then one row per
household. The quickest start is the [template](google-sheets-template.csv): in
Google Sheets, choose **File → Import → Upload**, then rename the tab to
`Deliveries`.

| Column                | Required    | Example                                    | What it's for                                                                                                                                                                          |
| --------------------- | ----------- | ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ID                    | Recommended | `AFP-014`                                  | A code that stays with the household. Without it, a row is identified by its row number, which changes when rows are sorted or inserted. Saving routes back to the sheet will need it. |
| Name                  | Yes         | `Maria Garcia`                             | The recipient or household, as couriers should see it.                                                                                                                                 |
| Address               | Yes         | `23-10 31st St, Apt 4B, Astoria, NY 11105` | The full street address with ZIP code. Include the apartment: couriers need it, and it doesn't confuse the address lookup.                                                             |
| Phone                 | No          | `718-555-0101`                             |                                                                                                                                                                                        |
| Language              | No          | `Spanish`                                  | The preferred language, so a volunteer who speaks it can take that route.                                                                                                              |
| Delivery Instructions | No          | `Ring bell twice`                          | Shown to the courier on the route sheet.                                                                                                                                               |
| Notes                 | No          | `Prefers halal items when available`       | Anything else staff should know.                                                                                                                                                       |
| Active                | No          | checkbox                                   | Untick to skip a household this week without deleting its row. A blank cell counts as active. Turn the column into checkboxes with **Insert → Checkbox**.                              |
| Latitude, Longitude   | No          | `40.7671`, `-73.9112`                      | Leave blank and the app looks the address up. Fill in both only to pin a household the lookup places wrong.                                                                            |

Some flexibility is built in:

- Column order doesn't matter.
- Header names ignore case, spaces and punctuation, and accept common
  alternatives: `Recipient` for Name, `Lat`/`Lng` for the coordinates,
  `Instructions` for Delivery Instructions, `Household ID` for ID.
- Blank rows are ignored.

When a row can't be used, it's skipped and listed by row number in the
**Sheet needs attention** panel, so nobody silently drops off the plan. A row is
skipped if it:

- is missing a name or an address
- repeats another row's ID
- has only one of Latitude or Longitude filled in
- has an address the lookup can't find

Rows whose address only matched approximately are still loaded, but flagged for
a second look.

## How loading works

- When the planner opens with no saved plan, it reads the sheet. From then on
  the plan is saved in your browser, so later edits to the sheet only come in
  when you click **Reload from Sheets**. Reloading replaces the current
  deliveries and clears the routes.
- Addresses without coordinates are looked up with Geoapify, using the same
  `GEOAPIFY_API_KEY` as the printed route maps. Only matches within about 9
  miles of the pantry count. Lookups are cached for 30 days, so after the
  first load only new or edited addresses use the free-tier quota. The first
  load of a long sheet takes a while, at roughly 4 addresses a second.
- Until Google Sheets is set up, the planner shows sample deliveries and says
  so in its status line.

## One-time setup

### Before you connect real data

The planner has no login. Once the variables below are set on a deployment,
anyone who can open that deployment's URL can load the whole delivery list,
including names, addresses and phone numbers. Before setting them on
production, restrict who can open it. Either turn on Vercel Deployment
Protection for the production domain (**Project → Settings → Deployment
Protection**), if your plan includes it, or add sign-in to the app. Preview
deployments already sit behind Vercel login.

The app reads the sheet through a Google **service account** rather than a
public link. A service account is a robot Google account. You share the sheet
with it the same way you'd share with a coworker, and only the server holds
its key, so the sheet itself stays private.

### Steps

1. In the [Google Cloud Console](https://console.cloud.google.com/), create or
   pick a project. Then enable the **Google Sheets API** under **APIs &
   Services → Library**.
2. Under **IAM & Admin → Service Accounts**, create a service account. It needs
   no roles. Open it, go to **Keys → Add key → Create new key → JSON**, and
   download the file. Treat the file like a password.
3. In the delivery sheet, click **Share** and add the service account's email
   (it ends in `.iam.gserviceaccount.com`) as a **Viewer**.
4. Set these environment variables: in `.env.local` for local development, and
   under **Project → Settings → Environment Variables** on Vercel.

   | Variable                             | Value                                                                                                           |
   | ------------------------------------ | --------------------------------------------------------------------------------------------------------------- |
   | `GOOGLE_SERVICE_ACCOUNT_EMAIL`       | `client_email` from the JSON key file                                                                           |
   | `GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY` | `private_key` from the JSON key file, including the `BEGIN`/`END` lines. Line breaks written as `\n` are fine.  |
   | `GOOGLE_SHEETS_SPREADSHEET_ID`       | The long ID in the sheet's URL, between `/d/` and `/edit`                                                       |
   | `GOOGLE_SHEETS_RANGE`                | Optional. Defaults to `Deliveries`. Put a tab name with spaces in single quotes, for example `'Delivery List'`. |

5. Restart the dev server, or redeploy. The status line under **Generate
   Routes** should now read "Loaded N deliveries from Google Sheets".

### Troubleshooting

If loading fails, the status line says "Couldn't load from Google Sheets:"
followed by what went wrong:

| Message says                                        | Fix                                                             |
| --------------------------------------------------- | --------------------------------------------------------------- |
| "The service account can't open the sheet"          | Share the sheet with the service account's email (step 3).      |
| "The Google Sheets API isn't enabled"               | Enable it for the service account's project (step 1).           |
| "Spreadsheet not found"                             | Check `GOOGLE_SHEETS_SPREADSHEET_ID`.                           |
| "The sheet has no tab called"                       | Rename the tab to `Deliveries`, or set `GOOGLE_SHEETS_RANGE`.   |
| "Couldn't sign in to Google as the service account" | Re-copy the email and the whole private key from the JSON file. |
| "The header row needs a Name … column"              | Make sure row 1 holds the column headers.                       |

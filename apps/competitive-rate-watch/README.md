# Competitive Rate Watch

Track an insurer’s SERFF rate filings against its competitors. See what changed
since your last visit, compare rate changes by state, and export filings to Excel.
The refresh agent checks documents behind 0% filings for changes it can cite.

![Recent changes for fictional carriers](images/what-changed.png)

| Rate changes by state | Insurer vs. competitors |
| --- | --- |
| ![Map of competitor rate changes](images/big-picture.png) | ![Rate levels over time](images/vs-competitors.png) |
| **Competitor programs** | **Filing detail** |
| ![Competitor programs and rate changes](images/competitors.png) | ![A filing’s rate change, timeline and sources](images/filing-detail.png) |

## Clone the source

```sh
git clone https://github.com/effectiveailabs/app-library.git
cd app-library
```

From here, [run the sample](#run-the-sample) or [publish your own copy](#publish-your-own-copy).

## Run the sample

Requires Node.js 20 or later, pnpm 9 and Python 3.10 or later. The sample runs
locally with fictional filings and needs no Effective account.

```sh
cd apps/competitive-rate-watch/code/apps/app-competitive-rate-watch/ui
pnpm install --frozen-lockfile
pnpm demo
```

Open the URL printed by `pnpm demo`. To change the sample, edit
[sample_data.py](code/apps/app-competitive-rate-watch/demo/sample_data.py) and restart.
Ctrl+C stops the sample and discards its in-memory state.

## Publish your own copy

You need App Build and App Publish in your Effective workspace. You and your team
need App Run to open the app. The release requests `serff:view`, `emails:send` and `users:view`.

1. **Create the app.** Start a general chat with **General Agent** in your workspace.
   Ask it to create a full Apps v2 app with ID `app-competitive-rate-watch` and
   replace its starter files with
   [the example source](code/apps/app-competitive-rate-watch/) from App Library.
   If the ID is taken, pick another `app-` ID and use it in both the destination
   folder `apps/<app ID>/` and `manifest.json`. Use that ID in the commands below.
   If the agent needs a source attachment, run this from the App Library checkout
   and attach the ZIP to the chat.

   ```sh
   git archive --format=zip --output=competitive-rate-watch.zip \
     HEAD:apps/competitive-rate-watch/code/apps/app-competitive-rate-watch
   ```

2. **Configure and preview.** Fill in `manifest.json` using [Configuration](#configuration).
   From the app folder, run `node tools/configure.mjs` to generate `worker/app_config.py`,
   then run `node tools/configure.mjs --check`. Keep the generated file with the manifest.
   In the Effective session, have the agent run:

   ```sh
   app install-deps app-competitive-rate-watch
   app check app-competitive-rate-watch
   app save app-competitive-rate-watch --message "Set up Competitive Rate Watch"
   app publish app-competitive-rate-watch --preview
   ```

3. **Publish.** Open the preview and check sign-in. When ready, ask the agent in
   the same chat to run `app publish app-competitive-rate-watch` and return the
   live link. See
   [Build an app in Effective](https://docs.effectiveai.app/guides/apps/build-in-effective)
   for sharing the live app with your team.

4. **Load the first filings.** As the person who will manage the dataset, run
   `app call app-competitive-rate-watch POST /api/admin/claim` in the Effective
   session. The first caller becomes the dataset admin. Sign in to the live app
   as that person. In **Admin**, click **Run refresh**, review the staged filings,
   then click **Publish and send alerts**. The first publish sets the alert baseline.

5. **Schedule alerts.** Select recipients under **Email updates**. As the dataset
   admin with App Manage, open **Schedules → New schedule** on the app dashboard.
   Create a daily run and a run on the first of each month for the
   [refresh agent](code/apps/app-competitive-rate-watch/agent/AGENT.md). In
   **Instruction**, set `send: instant` for the daily run and `send: monthly`
   for the monthly run.
   Refreshes wait for admin approval by default. Choose **Publish automatically**
   to let the agent publish them.

Live SERFF calls are billed under your Effective plan. Email delivery is subject
to your workspace’s policy and quotas.

## Configuration

Edit `manifest.json` and replace every `REPLACE_ME`.

| Field | Value |
| --- | --- |
| `title`, `description`, `icon` | App name, catalog description and icon. |
| `effectiveCapabilityBindings.emailRecipients` | Email allowlist. Add at least one approved address before publishing. |
| `rateWatch.org` | Effective workspace slug, used in filing and app links. Override with `rateWatch.filingUrl` (use `{t}` for the tracking number) or `rateWatch.appUrl`. |
| `rateWatch.customer`, `rateWatch.competitors` | Insurer and competitor entries. Give each a display `name` and optionally a `program` label. Set the matching fields below. |
| `rateWatch.market.trendsFrom` | First year shown in the trend charts. |
| `rateWatch.market.label`, `searchHint`, `namePlaceholder` | Market label, competitor search hint and example company name. |

### How filings match

Check known filings in Effective’s filings search and use their company names,
NAIC group codes, type of insurance and product names to choose these filters.

- **Market.** `rateWatch.market.typeOfInsurance` matches SERFF’s type of insurance
  with SQL `LIKE`. Any listed pattern can match. For example, `["04.0%"]` matches
  codes starting with `04.0` for homeowners. `rateWatch.market.since` includes
  submissions on or after that date. The SERFF filing type must contain “rate”.
- **Product name.** `rateWatch.market.productInclude` and `productExclude` are
  optional case-insensitive regular expressions applied to all sources.
  With `"productInclude": "homeowners"` and `"productExclude": "renters|condo"`,
  “Homeowners Preferred” passes and “Homeowners Condo” is excluded.
- **Insurer.** Enter each carrier’s NAIC group codes as numbers in `groups`.
  The main search uses those codes. An empty `groups` array blocks publishing
  unless the Florida search is configured.
  For each entry, the app checks whether the filing company name contains any
  of its `companies` strings and, if `product` is set, whether the filing product
  name contains that string. Both are case-insensitive literal matches. The first
  matching entry wins, so use distinct company names such as `ACME MUTUAL`.
- **Florida.** Set `rateWatch.market.florida.subTypeOfInsurance` to add a
  Florida-specific search, for example `"^homeowners multi-peril$"`. It matches
  the subtype with a case-insensitive regex and filters by company name.

Regex fields reject backslashes, apostrophes, and semicolons.

## Troubleshooting

- **A competitor has no filings.** Compare a known filing’s source fields with
  [the matching rules](#how-filings-match).
- **Refresh fails with “Effective app delegation was denied”.** Start it from the
  signed-in app or the refresh agent. A token from an API-key call can expire mid-run.
- **A Florida filing has no percentage.** Check the review sheet in the filing documents.
- **Someone gets no email.** Check their selection in **Email updates** and the
  deployed allowlist. Changes to the allowlist require a new release.

The [developer README](code/apps/app-competitive-rate-watch/README.md) covers the
code layout, design conversion and API routes.

## Verification and license

On December 3, 2026, the UI’s 22 tests and TypeScript check passed. A workspace
deployment loaded and published about 500 homeowners filings. Scheduled refreshes
and team email delivery were outside that check.

The example is MIT licensed. Dependencies retain their own licenses. Inter and
Space Grotesk are loaded from Google Fonts under the SIL Open Font License 1.1.

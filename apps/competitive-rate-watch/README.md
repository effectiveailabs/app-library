# Competitive Rate Watch

Watch one insurer's competitors' rate filings in every state and tell the team what changed. The app pulls the filings from SERFF every day, shows what is new since each person's last visit, compares the insurer's own rate moves with its competitors' state by state, and emails a daily list of changes and a monthly summary. For pricing, product and competitive intelligence teams.

The insurer, its competitors, the line of business and who gets emails are all set in one file, `manifest.json`, so the same code serves any insurer and any line.

![What changed since your last visit, with sample filings from fictional carriers](images/what-changed.png)

| Big picture | Insurer vs. competitors |
| --- | --- |
| ![Map of the average competitor rate change by state](images/big-picture.png) | ![Rate level over time for the insurer and each competitor](images/vs-competitors.png) |
| **Competitors** | **One filing** |
| ![Each competitor's program, states, latest change and total change](images/competitors.png) | ![A filing's change, its comparison with the last filing, timeline and sources](images/filing-detail.png) |

The screenshots show the synthetic sample data: every company, filing and number in them is made up.

## What it does

- **What changed:** new filings, decisions, dates taking effect and 0% filings since your last visit, each opened to its overall change, what the company's data supported, the comparison with its previous filing, the timeline and the insurer's own last change in that state.
- **Big picture:** a map and tables of competitor rate changes by state and year, the insurer's rate level against each competitor's, and how long regulators take to decide.
- **Competitors:** each competitor's program, states, latest change and total change since the first year shown. The team can hide a competitor or add one found by searching SERFF.
- **Inside 0% filings:** a read-only agent reads the documents of each new 0% filing and saves what changed inside it (factors, discounts, rules), keeping only items whose quote it finds in the named file.
- **Emails:** a daily email with each change and a monthly summary, to the team's list. **Export to Excel** downloads every filing.

## Run the sample

The local sample needs Node.js 20 or later, pnpm 9 and Python 3.10 or later. It runs the app's real Python backend with synthetic data in memory on the loopback address. It needs no Effective account, API key, SERFF access or email account.

From the root of the App Library repository:

```sh
cd apps/competitive-rate-watch/code/apps/app-competitive-rate-watch/ui
pnpm install --frozen-lockfile
pnpm demo
```

Open the address it prints (by default `http://127.0.0.1:5173/teamapps/app-competitive-rate-watch/`). The sample's insurer is the fictional Acme Mutual, with three fictional competitors and about 190 made-up homeowners filings dated around today. You should see:

- **What changed** lists about two dozen changes: new filings, decisions, 0% filings and dates now in effect. Each change to a filing is its own entry. Click a row to open the filing.
- **Big picture** shows the competitor map for the current year, "Acme Mutual vs. competitors" with a rate-level line per company, and filings waiting on regulators.
- **Competitors** lists the three competitors and Acme Mutual with their programs.
- **Admin** (bottom left) opens the admin panel. **Run refresh** reports that the local sample has no SERFF access.

To change the sample, edit [sample_data.py](code/apps/app-competitive-rate-watch/demo/sample_data.py) and restart. Stop the sample with Ctrl+C: it saves nothing, sends no email and makes no network requests beyond your browser loading the page fonts from Google Fonts.

## Deploy for an insurer on Effective

The source targets Effective Apps v2 with a Python Worker and the `effective-app-release/v1` release format. You need an Effective workspace with App Build and App Publish access, and people with App Run access. The app declares the `serff:view` (SERFF catalog), `emails:send` and `users:view` capabilities in `manifest.json`.

1. **Create the app.** In Effective, create a full Apps v2 app with ID `app-competitive-rate-watch` (or your own ID; see Troubleshooting). Clone the source repository Effective creates for it.
2. **Add the code.** Copy the contents of [code/apps/app-competitive-rate-watch](code/apps/app-competitive-rate-watch/) into `apps/<app ID>/` in your checkout, replacing the starter.
3. **Find the companies.** For the insurer and each competitor, find the company names they file under in SERFF and their NAIC group codes. The Effective filings search lists them by carrier, state and line.
4. **Fill in `manifest.json`.** Replace every `REPLACE_ME` (see [Configuration](#configuration)).
5. **Copy the setup to the backend**, then commit and push to `main`:

   ```sh
   node apps/<app ID>/tools/configure.mjs
   ```

   It checks `manifest.json` and writes `worker/app_config.py`, the copy the backend reads (the backend receives only the worker's `.py` files). Never edit that file by hand.
6. **Build the release** from the checkout root. The build installs the locked dependencies, runs the tests and type check, and stops while a field is still `REPLACE_ME`, the email list is empty, or `worker/app_config.py` is stale.

   ```sh
   node apps/<app ID>/build-release.mjs --out ../release.json
   ```

7. **Upload and deploy** with the Apps API on your workspace, using an Effective credential with App Publish:
   - Send `appId`, `sourceSha`, `bundleSha256` and `bundleSizeBytes` from the builder to `POST /api/v2/apps/release-uploads`. If the response includes an upload target, PUT the bundle to its signed URL with the returned headers. Send your Effective credential only to your workspace API, never to the upload URL.
   - Send `appId`, `sourceSha`, `bundleSha256` and `expectedLiveDeploymentId` (null for the first deployment) to `POST /api/v2/apps/deployments` with a fresh `Idempotency-Key`. Poll the `Location` it returns until `status` is `succeeded`.
8. **Make yourself the admin.** Call `POST /api/admin/claim` on the deployed app once, with your Effective API key as a bearer token or with `app call <app ID> POST /api/admin/claim` in an Effective session. The first caller becomes the dataset admin. Then open the app signed in to Effective; the **Admin** panel appears.
9. **Load the data.** In the Admin panel, click **Run refresh** (a few minutes), then **Publish and send alerts** when it is staged. The first publish records every filing already on file as known, so nobody is emailed about history.
10. **Turn on emails and the agent.** Add the team under **Email updates** (only addresses in the manifest's allowlist). Create two scheduled runs of the app's refresh agent (`agent/AGENT.md`): daily, publishing with `send: instant`, and on the 1st of each month, publishing with `send: monthly`.

A deployment creates or migrates the app's D1 database. Refreshes read the SERFF catalog through your workspace, and live SERFF calls are billed under your Effective plan. Email delivery is subject to your workspace's policy and quotas.

## Configuration

Everything that differs between insurers is in `manifest.json`:

| Field | What it is |
| --- | --- |
| `title`, `description`, `icon` | The app's name (page header, browser tab, email subjects), its catalog card and icon. A title ending in `(demo)` shows in the header as the name with a Demo badge. |
| `effectiveCapabilityBindings.emailRecipients` | The only addresses the app may email. The platform enforces this list; the team picks from it under **Email updates**. |
| `rateWatch.org` | Your Effective organization's slug. Filing links go to `https://<org>.effectiveai.app/filing/<tracking number>` and emails link to `https://<org>--<app ID>.hub.effectiveai.app`. Set `rateWatch.filingUrl` (containing `{t}`) or `rateWatch.appUrl` to change them. |
| `rateWatch.customer` | The insurer the app is for. `companies`: upper-case parts of its SERFF filing company names (a filing belongs to it when the company name contains one). `groups`: its NAIC group codes. Optional `product` (must appear in the product name) and `program` (the label on Competitors). |
| `rateWatch.competitors` | The same fields for each competitor. The team can hide these and add more in the app; the app saves only those changes, so removing or renaming one here takes effect. |
| `rateWatch.market.typeOfInsurance` | SERFF type-of-insurance patterns (SQL `LIKE`), for example `["04.0%"]` for homeowners. |
| `rateWatch.market.productInclude`, `productExclude` | Optional patterns on the product name, for example `"renters\|condo"` to leave those out. They apply to every filing, Florida's included. |
| `rateWatch.market.since`, `trendsFrom` | The first submission date fetched, and the first year the trend charts show. |
| `rateWatch.market.florida` | Optional `{ "subTypeOfInsurance": "<pattern>" }`. Florida files under its own sub-types rather than the NAIC codes; name the Florida sub-type (for example `"^homeowners multi-peril$"`) to include its filings. |
| `rateWatch.market.label`, `searchHint`, `namePlaceholder` | Wording: "\<label> rate filings", the hint and example name in the add-a-competitor search. |

Keep company names specific: `"AMERICAN"` alone would match many unrelated companies. Values that go into SERFF queries may not contain quotes; `configure.mjs` refuses them.

## How the data stays current

- The `refresh` job queries SERFF for the market and the roster's group codes (plus the Florida source when set), reads Florida review sheets for the overall change, fills effective dates the catalog lacks from the filing summary, stages the new dataset and records what changed.
- The refresh agent reads new 0% filings with the app's own tools and saves quote-checked findings, then publishes. While **Each refresh waits for you** is on (the default), an admin publishes from the Admin panel; switch to **Publish automatically** once you trust it.
- Publishing sends the daily email of new changes (SERFF often posts a filing days after its date, so "new" means new to the app) and, on the monthly run, the monthly summary. An admin can preview who would get what with `POST /api/admin/notify` and `"dryRun": true`.

The [developer README](code/apps/app-competitive-rate-watch/README.md) covers the code layout, the design-to-React conversion and the API routes.

## Troubleshooting

- **The build stops with "manifest.json is not ready".** It lists each `REPLACE_ME` left, an empty email list, or a stale `worker/app_config.py`. Fill them in, run `node tools/configure.mjs` and commit both files.
- **The build says the `id` must be the app folder's name.** `manifest.json` `id` and the folder `apps/<app ID>/` must match the ID you created the app with.
- **"No filings loaded yet".** No refresh has been published. Run one from the Admin panel and publish it.
- **A refresh fails with "Effective app delegation was denied".** The refresh job keeps the sign-in of the call that started it, and an API-key call's app token can expire before the job ends. Start refreshes from the app while signed in, or from the refresh agent.
- **A competitor has no filings.** Check its `companies` and `groups` against SERFF, and that `typeOfInsurance` matches its filings. Florida filings appear only with `rateWatch.market.florida` set.
- **Some Florida filings show no percentage.** The app reads Florida's overall change from the review sheet in the filing documents; when a filing has none yet, it shows "No % stated" or "Not listed yet".
- **Someone gets no email.** Their address must be in `effectiveCapabilityBindings.emailRecipients` (redeploy after changing it) and on the app's **Email updates** list.
- **The local sample's address differs.** Use the address `pnpm demo` prints; Vite picks a free port if 5173 is busy.

## Verification and licenses

Verified on December 3, 2026 with Node.js 24, pnpm 9.12 and Python 3.13. From the `ui` directory, `pnpm test` (22 tests) and `pnpm exec tsc` pass, and `pnpm demo` serves the screens shown above from the synthetic data through the shipped Python backend and migrations. The template was also deployed as an Apps v2 app on an Effective workspace with a homeowners setup of four carriers. A refresh pulled and published about 500 SERFF filings, and the screens, filing links and admin flow were checked there. `pnpm build` and `build-release.mjs` refuse the placeholder `manifest.json` by design. Not verified here: the scheduled refresh agent and email delivery to a team list.

The example source is MIT licensed. React, TanStack Query and Router, Tailwind CSS, Vite, ExcelJS and the other packages in `ui/package.json` are installed as separately licensed dependencies. The Effective Apps SDK and UI packages are installed from their published npm packages and retain their own terms. The Inter and Space Grotesk fonts are loaded from Google Fonts under the SIL Open Font License 1.1. This repository does not vendor dependency source or fonts.

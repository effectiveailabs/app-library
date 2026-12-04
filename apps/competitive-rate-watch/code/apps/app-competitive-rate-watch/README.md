# Competitive Rate Watch

One customer's competitors' rate filings in every state: what changed since your
last visit (including what moved inside 0% filings), the big picture against the
customer, and each competitor's moves. The customer, its competitors, the line of
business and who gets emails are all set in one file, `manifest.json`, so the
same app serves any customer.

## Run the sample locally

```bash
cd ui
pnpm install --frozen-lockfile
pnpm demo
```

`pnpm demo` runs the real Python backend (`demo/server.py`) with synthetic sample
data (`demo/sample_data.py`: a fictional customer, three fictional competitors and
their made-up filings) and the interface's dev server, both on 127.0.0.1. It needs
Python 3.10 or later and no Effective account. SERFF and email calls answer "not
available in the local demo". Ctrl+C stops it and discards all data.

## Set it up for a customer

Everything you change for a customer is in `manifest.json`. Nothing else needs
editing.

1. Create the app in the customer's organization through the Effective Apps API
   (its source lands in `apps/<app ID>/`), and copy this folder's files into it.
   Keep the starter's `id` in `manifest.json`: it is the folder name.
2. Fill in `manifest.json`. Every `REPLACE_ME` must go.

   | Field | What it is |
   | --- | --- |
   | `title`, `description`, `icon` | The app's name (page header, page title, email subjects), its catalog card and icon. A title ending in `(demo)` shows in the header as the name with a Demo badge. |
   | `effectiveCapabilityBindings.emailRecipients` | The only addresses the app may email. The platform enforces this list. |
   | `rateWatch.org` | The customer's organization slug. Filing links go to `https://<org>.effectiveai.app/filing/<tracking number>` and emails link to `https://<org>--<app ID>.hub.effectiveai.app`. Set `rateWatch.filingUrl` (with `{t}`) or `rateWatch.appUrl` to override. |
   | `rateWatch.customer` | The customer, always first. `companies`: upper-case parts of the SERFF filing company names that belong to it. `groups`: its NAIC group codes. Optional `product` (must appear in the product name) and `program` (the label on the Competitors page). |
   | `rateWatch.competitors` | The same fields for each competitor. The team can hide these and add more in the app; the app saves only those changes, so removing or renaming a competitor here takes effect. |
   | `rateWatch.market.typeOfInsurance` | SERFF type-of-insurance patterns (SQL `LIKE`), e.g. `["04.0%"]` for homeowners. |
   | `rateWatch.market.productInclude`, `productExclude` | Optional patterns on the product name, e.g. `"condo\|renters"` to leave those out. |
   | `rateWatch.market.since`, `trendsFrom` | First submission date fetched, and the first year the trend charts show. |
   | `rateWatch.market.florida` | Optional `{ "subTypeOfInsurance": "<pattern>" }`: Florida files under its own sub-types rather than the NAIC codes, so name the Florida sub-type to include its filings. |
   | `rateWatch.market.label`, `searchHint`, `namePlaceholder` | Wording: "\<label> rate filings", the add-a-competitor search hint and example name. |

   Find company names and group codes with the Effective filings search, or in
   SERFF: `select company_name, naic_group_code, count(*) from serff_filing_info
   where type_of_insurance like '04.0%' group by 1, 2`.
3. Check it and copy it to the backend, then commit:

   ```bash
   node tools/configure.mjs
   ```

   The backend receives only the worker's `.py` files, so it reads a copy of
   `manifest.json` in `worker/app_config.py`. That file is generated; never
   edit it. Every build (`pnpm build`, `app publish`, `build-release.mjs`)
   stops with a message while a field is still `REPLACE_ME`, the email list
   is empty, or the copy is stale. The dev server only needs the copy current.
4. Publish, then make yourself the dataset admin (the first caller wins):
   `app call <app ID> POST /api/admin/claim`. Open the app signed in to
   Effective; the admin panel appears. **Run refresh** pulls the filings from
   SERFF (a few minutes) and **Publish and send alerts** makes them current.
   Start refreshes from the app or the refresh agent, not with an API key: the
   job keeps the token of the call that started it, and an API key's app token
   can expire before the job ends. The first publish records everything
   already on file as known, so the team is emailed only about later changes.
   Then add the two Effective subscriptions that start the refresh agent (see
   "Refresh and emails").

The interface takes the customer's name, the years, program labels, links and
wording from the config the backend sends with the dataset (`/api/dataset`
returns it as `config`), so changing them needs no interface change.

## How the interface is made

The screens come from the approved design, `design/Main.dc.html` (a Claude
Design canvas). `tools/dc2react.py` converts it into `ui/src/generated/`:

```bash
python3 tools/dc2react.py design/Main.dc.html ui/src
```

Edit the design file, not the generated files. `ui/src/RateWatch.tsx` adds what
the design cannot do on its own: loading the dataset, saving each person's
read state and alert choices, and the Excel export.

## Data

`GET /api/dataset` returns the filing dataset stored in the app's file storage
(`dataset/current.json`). A dataset admin replaces it in pieces with
`POST /api/admin/dataset` (`uploadId`, `index`, `total`, `text`); the last piece
is checked and stored. `POST /api/admin/claim` makes the first caller the admin.
Each person's settings live in D1 (`prefs`, keyed by user ID).

This app has a React + Vite interface and a Python backend. The backend runs in
an isolated runtime with its own database and file storage.

## Structure

```
ui/                       # React + Vite interface
worker/
  app_backend.py          # Authenticated /api/* routes
  migrations/             # Optional ordered *.sql database migrations
mcp/
  tools.json              # Optional MCP tool catalog
manifest.json             # App catalog metadata
app.yaml                  # Runtime contract and release shape
build-release.mjs         # Builds the release bundle from the last commit
```

Start with `ui/src/App.tsx` for the interface and
`worker/app_backend.py` for authenticated API routes. The runtime passes a
scoped `app` context to Python with `identity`, `DB` (the database), `BLOBS`
(file storage), `jobs`, and the app's allowlisted Effective API client.
Application code never receives platform credentials.

`fetch(request, app)` receives a `workers.Request`. Parse query parameters with
`urllib.parse.parse_qs(urlsplit(str(request.url)).query)`; there is no
`request.query` or `request.query_params`. Read JSON bodies with
`await request.json()`. The scoped `app` context is separate from the request.


The interface is secure by default. In a deployed app, `AppAuthGate` signs the
user in through their normal Effective sign-in and checks that they may run the
app. Use `apiFetch()` from `ui/src/lib/api.ts` for every `/api/*` request; it
sends the user's app credential only to the app's own origin. Do not implement
a separate login flow or read identity tokens from application code. A sign-in
lasts up to 12 hours. Backend and MCP calls check the user's current App Run
permission, so removing access also stops calls using an existing sign-in.

Add database migrations as ordered files such as
`worker/migrations/0001_initial.sql`. Declare MCP tools in `mcp/tools.json`,
then implement matching `call_tool(name, args, app, identity)` handling in the
Python backend.

## Build and deploy

Commit your changes on a branch and push it, then build the release bundle from
the repository root:

```bash
node apps/<app ID>/build-release.mjs --out ../release.json
```

It installs the interface's locked dependencies and runs its tests and type
check first. Deploy the release bundle through the Effective Apps API. The backend runs
only in the deployed app.

In an Effective agent session, the `app` command does the same:

```bash
app install-deps <app ID>
app check <app ID>
app save <app ID> --message "Describe the change"
app publish <app ID>
```

## Refresh and emails

- `worker/pipeline.py` builds the SERFF queries from the config and holds the
  build rules (effective dates, Florida review sheets). `worker/roster.py` merges
  the config's roster with the team's changes. `worker/refresh.py` runs them as the `refresh` job through the app's
  `serff:view` access, stages the result in `dataset/staged.json`, records the
  diff in `refresh_runs`, and queues new 0% rate filings in `zero_readings`.
- The agent (`agent/AGENT.md`) reads queued 0% filings with the app's own tools
  and saves findings with `save_zero_reading`; the app keeps only items whose
  quote it finds in the named file.
- `publish_refresh` (agent) or **Publish and send alerts** (admin panel) makes
  the staged data current and sends emails. While `review` is on (default), the
  agent only marks it ready and an admin publishes from the app.
- Emails use the platform's `custom` template through `emails:send`. Recipients
  must be in `manifest.json` `effectiveCapabilityBindings.emailRecipients`
  and on the app's email list (**Email updates**); emails go straight to them.
  `POST /api/admin/notify` with `"dryRun": true` previews who would get what
  without sending.
- Two Effective subscriptions start the agent: daily (`send: instant`) and on the
  1st of each month (`send: monthly`).

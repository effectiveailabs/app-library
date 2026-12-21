# Competitor Filing Newsletter

A weekly newsletter of one insurer's competitors' SERFF filings, in lanes the
insurer chooses. The desk agent drafts each issue as one Markdown edition with
hidden filing appendices and an evidence ledger; the reader parses and checks the
edition and shows it with per-lane counts, filings and market evidence. The
customer, its named competitors, the lanes and the states are set in one file,
`manifest.json`, so the same app serves any customer.

This is a generic Apps v2 port of a legacy (v1) newsletter app. The reader UI,
the edition grammar and its checks, and the agent's operating package are the
legacy app's. The legacy PostgREST tables became D1 tables behind `/api/*`
routes, the Context Base package became `desk/` read through `read_desk_doc`,
and the two legacy agents (producer loop and concierge) became one agent.
Delivery, recipients and sends were disabled in the legacy app and are left out.

## Run the sample locally

```bash
cd ui
pnpm install --frozen-lockfile
pnpm demo
```

`pnpm demo` runs the real Python backend (`demo/server.py`) for the fictional
sample desk (`demo/sample-manifest.json`) with the two sample issues in
`demo/sample_editions`, and the interface's dev server, both on 127.0.0.1. It
needs Python 3.10 or later and no Effective account. SERFF calls answer "not
available in the local demo". Ctrl+C stops it and discards all data.

## Tests

```bash
python3 -m unittest discover tests   # archive and the agent's tools
cd ui && pnpm test && pnpm exec tsc   # reader, edition checks, sample issues
```

Tests run against the sample desk, so they pass before and after the app is set
up for a customer.

## Set it up for a customer

Everything you change for a customer is in `manifest.json`; the
[library README](../../../README.md#configuration) explains each field. Then:

```bash
node tools/configure.mjs
```

It renders the package templates in `desk/` with the manifest's values and
writes the generated copies: `worker/app_config.py` (the worker's settings and
the rendered package) and `ui/src/lib/desk.generated.ts` (the reader's title,
lanes, states and carrier prefixes), plus the sample desk's copies in
`demo/sample_config.py` and `ui/src/lib/desk.sample.ts`. Never edit them. Every
build (`pnpm build`, `app publish`, `build-release.mjs`) stops with a message
while a field is still `REPLACE_ME` or a copy is stale. The checks also refuse
quotes, backslashes and semicolons in values that reach the roster SQL.

## How an issue is made

1. A schedule, or a person, asks the agent (`agent/AGENT.md`) for the next draft.
   It reads the operating package with `read_desk_doc`, starting with
   `sops/weekly-loop.md`, and the latest edition with `list_editions` and
   `get_edition`.
2. It records the run with `record_run` (one stable session ID and window; a
   retry recovers the same run).
3. It runs the roster query from `newsletter/roster.md` with `serff_sql`, then
   reads candidate filings with `list_filing_files` and `read_filing_file`.
4. It writes the edition (frontmatter lanes and dates, lead stories, lane
   activity, market research, coverage details, and the hidden `### Filing
   activity`, `### Cited filings` and `### Evidence ledger` sections), applies the
   bundled humanizer, and saves it with `save_draft_edition`. Saving the same
   issue number again replaces the draft.
5. It reads the stored edition back with `get_edition`, then closes the run with
   `record_run`.
6. A person reviews the draft in the app and asks the agent to publish it, which
   it does with `set_edition_status`. Nothing is emailed.

The reader (`ui/src/lib/edition.ts`, `evidenceLedger.ts`) checks every edition
it shows: exact section headings, week counts, disposition breakdown and overlap
against the evidence ledger, typed sources, lanes and dates. An edition that
fails shows as an invalid draft with each problem listed.

## Data

| Table | Holds |
| --- | --- |
| `editions` | One row per issue: issue number, title, status (`draft`, `published`, `frozen`, `sent`) and the Markdown. |
| `runs` | The agent's runs: kind, session, status, and `stats` JSON with the window, counts, corrections and open gates. |
| `feedback` | Reader requests and evidence corrections, with their status. |

What the desk tracks (the About page) comes from `manifest.json`, not a table.

## API and tools

| Route | Returns |
| --- | --- |
| `GET /api/editions` | Every edition, newest issue first. |
| `GET /api/runs` | The agent's runs, newest first. |
| `GET /api/feedback` | Reader feedback, newest first. |
| `GET /api/tracking_config` | What the desk tracks. |
| `GET /api/health` | The app and the signed-in user. |

The agent's tools (`mcp/tools.json`): `read_desk_doc`, `serff_sql`,
`list_filing_files`, `read_filing_file`, `list_editions`, `get_edition`,
`save_draft_edition`, `set_edition_status`, `list_runs`, `record_run` and
`list_feedback`. The only writes are a draft edition, its run record and, when a
person asks, an issue's status.

## Structure

```
ui/                       # React + Vite reader
worker/
  app_backend.py          # /api/* routes and MCP tool handling
  serff.py                # SERFF SQL and filing files
  store.py                # D1: editions, runs, feedback
  app_config.py           # Generated from manifest.json and desk/
  migrations/             # Ordered D1 migrations
desk/                     # The agent's operating package (templates)
agent/AGENT.md            # The desk agent
mcp/tools.json            # The agent's tools
demo/                     # Local demo backend, sample desk and sample issues
tests/                    # Python tests
tools/                    # configure.mjs and the manifest checks
manifest.json             # The customer's setup and app catalog metadata
app.yaml                  # Runtime contract and release shape
build-release.mjs         # Builds the release bundle from the last commit
```

The interface is secure by default. In a deployed app, `AppAuthGate` signs the
user in through their normal Effective sign-in and checks that they may run the
app. Use `apiFetch()` from `ui/src/lib/api.ts` for every `/api/*` request.

## Build and deploy

Commit your changes, then build the release bundle from the repository root:

```bash
node apps/<app ID>/build-release.mjs --out ../release.json
```

It installs the interface's locked dependencies and runs its tests and type check
first. In an Effective agent session, the `app` command does the same:

```bash
app install-deps <app ID>
app check <app ID>
app save <app ID> --message "Describe the change"
app publish <app ID>
```

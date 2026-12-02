# Filings and Rate Watch

A Filings and Rate Watch app.

This app has a React + Vite interface and a TypeScript backend. The backend runs in
an isolated runtime with its own database and file storage.

## Structure

```
ui/                       # React + Vite interface
worker/
  app_backend.ts          # Authenticated /api/* routes
  migrations/             # Optional ordered *.sql database migrations
mcp/
  tools.json              # Optional MCP tool catalog
manifest.json             # App catalog metadata
app.yaml                  # Runtime contract and release shape
build-release.mjs         # Builds the release bundle from the last commit
```

Start with `ui/src/App.tsx` for the home page, `ui/src/router.tsx` to add pages, and
`worker/app_backend.ts` for authenticated API routes. The runtime passes a
scoped `AppContext` to TypeScript with `identity`, `DB`, `BLOBS`, and
`app.effective.api.*`, the same generated Effective API SDK used by procedures.
The types in `worker/app-context.ts` and `types/effective-api.d.ts` provide
editor completion. The generated declarations stay outside `worker/` so the
release does not package them as a runtime module. Application code never receives platform credentials.

Export `fetch(request: Request, app: AppContext)` for authenticated `/api/*`
routes and `callTool(name: string, args: unknown, app: AppContext)` for MCP.
Read bodies with `await request.json()` and query parameters with
`new URL(request.url).searchParams`. Keep `/api/health` independent of a user
because deployment readiness probes call it before a user signs in.

For example, `await app.effective.api.listFilings({ source: 'serff', limit: 25 })`
uses the caller's identity and the app's published `effectiveCapabilities`.
Declare the required capabilities in `manifest.json`; the SDK does not bypass
them or the caller's resource permissions. API failures throw errors that your
handler can catch. Procedure operations requiring a logical run are unavailable.

Backend compilation accepts committed relative `.ts` and `.js` imports. It does
not install npm packages or provide Node.js APIs. Direct network access is disabled;
Effective calls go through the host SDK. Jobs and schedules are not supported.
Publishing checks syntax and handler exports, but does not run a TypeScript type
check. Use your editor or `tsc --noEmit --strict --target es2022 --module esnext
--moduleResolution bundler --lib es2022,dom worker/app_backend.ts` with your own
toolchain to check backend types before publishing.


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
TypeScript backend.

## Build and deploy

Commit your changes on a branch and push it, then build the release bundle from
the repository root:

```bash
node apps/app-filings-watch/build-release.mjs --out ../release.json
```

It installs the interface's locked dependencies and runs its tests and type
check first. Deploy the release bundle through the Effective Apps API.

In an Effective agent session, the `app` command does the same:

```bash
app install-deps app-filings-watch
app check app-filings-watch
app save app-filings-watch --message "Describe the change"
app publish app-filings-watch
```

## Filings and Rate Watch behavior

Create a private watch for new filings, revisions to requested rates, or status
changes. Filter by state, carrier name or NAIC code, insurance line, filing
type, tracking number, or minimum requested rate. The optional approval
filter applies only to status-change updates. Unknown rates cannot match a
numeric threshold. The feed examines the latest 100 received events.

The left navigation lists **All Matches**, **All Activity**, and your named
watches. Select a watch to see its feed and edit its criteria. The sidebar
shows match counts for the current feed. **All Matches** opens by default and
shows one row per event matching any of your watches, with the matching watch
names. **All Activity**
shows the latest received events and has temporary search and filters.
**Save as watch** copies the search and selected filters into the watch editor.

The feed reads received events and server-computed watch matches from
`GET /api/updates`. Each response carries the latest 100 updates and a map of
event IDs to matching watch IDs. The optional `watch` query parameter limits
the response to one saved watch. The preview uses the same handler with local D1.

### Browse recent SERFF filings

**Recent filings** calls Effective's SERFF catalog under the signed-in user's
`serff:view` access. The catalog shows current filing metadata, statuses and
reported rates. It supports state and company filters and paginates in batches
of 25. Catalog results do not enter the event feed or trigger watches.

### Connect the SERFF stream

Effective's standard outbound webhooks do not publish SERFF events. Run the
forwarder from a platform-side integration authorized to read the SERFF stream.
Use a separate app invocation key and source cursor for each subscriber. The
destination sees the key owner's identity and isolates both events and watches
by organization and user. Keep invocation keys in the integration's secret store.

1. Read a page from the authorized `serff_filing_update` stream. Filter to
   `filing_discovered`, `rate_information_changed`, and `status_changed`.
   For the first page supply a start time. For later pages pass the saved cursor
   with `--cursor`. For example, in an authorized Effective session:

   ```bash
   streams read serff_filing_update --from "$START_TIME" \
     --subtypes '["filing_discovered","rate_information_changed","status_changed"]'
   ```

2. Set `FILINGS_WATCH_APP_URL` to the published app URL and inject
   `FILINGS_WATCH_APP_KEY` from the subscriber's secret. Give the forwarder the
   stream response JSON on stdin:

   ```bash
   node scripts/forward-serff-page.mjs < serff-page.json
   ```

3. Save the cursor printed by the forwarder after a successful exit. On any
   failure, keep the previous cursor and replay that page. The Worker uses the
   source event ID to deduplicate replays and returns `accepted: false` for a
   duplicate. The forwarder handles one page and can be called by the
   integration's scheduler.

`POST /api/updates` accepts native stream events (`id`, `type`, `subjectId`,
`createdAt`, `payload`) and already-normalized events. Raw rate revisions use
the before/after company rate rows. Requested and indicated percentages are
weighted by written premium when available and averaged otherwise. The initial
extraction establishes a baseline, so raw discovery events can have no rate.
Raw status and rate events may also omit company or product names. The adapter
can use its authorized catalog data to supply missing metadata and rates in the
normalized form. Keep historical before/after figures tied to their source event.

Normalized events require `id`, `createdAt`, `kind`, `trackingNumber`, and
`state`. The allowed kinds are the same three stream subtypes. Send `company`,
`product`, `line`, `filingType`, `naicGroup`, `naicCompanies`, `status`,
`previousStatus`, and `submittedOn` when available. Use percentages or null for
`requestedRate`, `previousRequestedRate`, and `indicatedRate`.

### Enable email alerts in your deployment

Email is off in the public demo. Configure it in your own app release. Keep real
recipient addresses in a private deployment repository. Merge the following
configuration into `manifest.json` and replace the example address with the
recipient's Effective account address before building the release.

```json
{
  "effectiveCapabilities": ["serff:view", "users:view", "emails:send"],
  "effectiveCapabilityBindings": {
    "emailRecipients": ["watch-owner@example.com"]
  }
}
```

The `users:view` capability lets the backend match the entered address to the
verified watch owner's Effective account. The `emails:send` capability uses
Effective's transactional sender, which checks each destination against the
release's approved recipient list and applies the workspace's email policy.
The release can list up to 20 addresses. The UI only receives whether the
release has email configured.

After deploying, edit a watch, select **Email me on new matches**, and enter
your approved Effective account address. Existing watches are opted out until
edited. Connect the SERFF forwarder with an invocation key owned by the same
user. A newly received event that matches several of that user's opted-in
watches produces one email naming those watches and linking to the filing.
Browsing the catalog, editing a watch, and replaying an already processed event
leave previous email deliveries alone.

The Worker stores pending email matches with the accepted event. It claims the
delivery in D1 before calling Effective. The SDK generates a fresh idempotency
key per call, so a timed-out send has an unknown outcome and the app leaves it
for inspection. The forwarder reports confirmed send failures and unknown
outcomes to stderr while continuing to ingest events. An account lookup failure
before dispatch can be retried with the same SERFF event ID and source cursor.

### Local preview

Install UI dependencies with `pnpm install` in `ui/`. From a shell with the
Effective CLI, run `effective apps dev . --port 0` in this directory and open
the URL printed by the CLI. Local D1 state lives under `.effective/local/`.

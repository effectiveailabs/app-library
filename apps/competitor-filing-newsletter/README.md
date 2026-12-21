# Competitor Filing Newsletter

A weekly newsletter of an insurer's competitors' filings in the specialty lines
it chooses: new filings, state decisions, objection letters and resolved
objection threads, with the stories behind them and a hidden evidence ledger
that the reader checks. An agent runs the desk's weekly loop: it discovers
filings in SERFF with the desk's roster query, reads the documents, writes one
Markdown edition and saves it as a draft. Readers open the newsletter in the
app and ask the same agent about any story or filing. The app sends no email.

This is the Apps v2 version of a legacy newsletter app, made generic: the
reader, the edition format and its checks, and the agent's operating package
are the same, and everything specific to one insurer is set in `manifest.json`.

![An issue with activity by lane](images/latest-issue.png)

![Every filing in the issue, by lane and regime](images/all-filings.png)

## Clone the source

```sh
git clone https://github.com/effectiveailabs/app-library.git
cd app-library
```

From here, [run the sample](#run-the-sample) or [publish your own copy](#publish-your-own-copy).

## Run the sample

Requires Node.js 20 or later, pnpm 9 and Python 3.10 or later. The sample runs
locally with a fictional desk (Harborline, in
[sample-manifest.json](code/apps/app-competitor-filing-newsletter/demo/sample-manifest.json))
and two fictional issues, and needs no Effective account.

```sh
cd apps/competitor-filing-newsletter/code/apps/app-competitor-filing-newsletter/ui
pnpm install --frozen-lockfile
pnpm demo
```

Open the URL printed by `pnpm demo`. The sample issues are Markdown files in
[demo/sample_editions](code/apps/app-competitor-filing-newsletter/demo/sample_editions);
the UI tests check that each one passes the reader's edition checks. SERFF is
not available locally. Ctrl+C stops the sample and discards its in-memory state.

## Publish your own copy

You need App Build and App Publish in your Effective workspace. You and your team
need App Run to open the app. The release requests `serff:view`.

1. **Create the app.** Start a general chat with **General Agent** in your workspace.
   Ask it to create a full Apps v2 app with ID `app-competitor-filing-newsletter` and
   replace its starter files with
   [the example source](code/apps/app-competitor-filing-newsletter/) from App Library.
   If the ID is taken, pick another `app-` ID and use it in both the destination
   folder `apps/<app ID>/` and `manifest.json`. Use that ID in the commands below.
   If the agent needs a source attachment, run this from the App Library checkout
   and attach the ZIP to the chat.

   ```sh
   git archive --format=zip --output=competitor-filing-newsletter.zip \
     HEAD:apps/competitor-filing-newsletter/code/apps/app-competitor-filing-newsletter
   ```

2. **Configure and preview.** Fill in `manifest.json` using [Configuration](#configuration).
   From the app folder, run `node tools/configure.mjs`, then
   `node tools/configure.mjs --check`. Keep the generated files with the manifest.
   In the Effective session, have the agent run:

   ```sh
   app install-deps app-competitor-filing-newsletter
   app check app-competitor-filing-newsletter
   app save app-competitor-filing-newsletter --message "Set up Competitor Filing Newsletter"
   app publish app-competitor-filing-newsletter --preview
   ```

3. **Publish.** Open the preview and check sign-in. When ready, ask the agent in
   the same chat to run `app publish app-competitor-filing-newsletter` and return the
   live link. See
   [Build an app in Effective](https://docs.effectiveai.app/guides/apps/build-in-effective)
   for sharing the live app with your team.

4. **Schedule the drafts.** With App Manage, open **Schedules → New schedule** on
   the app dashboard and create a weekly run of the
   [desk agent](code/apps/app-competitor-filing-newsletter/agent/AGENT.md) that asks it
   to prepare the next draft edition, for example on Monday morning. Each run
   saves one draft and its run record; it never publishes or sends.

5. **Publish an issue.** Read the draft in the app (it shows a **draft** badge),
   then ask the desk agent in the app's chat to publish it by number, for example
   "Publish issue 3". It can also return an issue to draft. Drafts are visible to
   everyone who can open the app, and publishing sends no email.

Live SERFF calls are billed under your Effective plan.

## Configuration

Edit `manifest.json` and replace every `REPLACE_ME`.
[sample-manifest.json](code/apps/app-competitor-filing-newsletter/demo/sample-manifest.json)
is a complete example.

| Field | Value |
| --- | --- |
| `title`, `description`, `icon` | App name (also the newsletter's masthead), catalog description and icon. |
| `newsletter.customer` | The insurer the desk is for: its short `name` ("Why it matters for …"), `legalName`, and `match`, a lower-case part of its SERFF company names. The discovery query leaves out every company name containing `match`. |
| `newsletter.tenantUrl` | The customer's Effective address, `https://<workspace>.effectiveai.app`. Every filing and artifact link in an edition points there. |
| `newsletter.states` | Two-letter state codes to cover, or `[]` for every state. |
| `newsletter.audience`, `cadence` | Who reads the newsletter and when it comes out, for the agent's voice and the About page. |
| `newsletter.lanes` | One entry per lane: an `id` (lower-case, with `-`), a short `label`, an optional `prose` name for sentences, a `topic` line for the About page, the NAIC `toi` codes, `keywords` (SQL `ILIKE` patterns such as `"%liquor%"`), the named `competitors` that lead the lane, and optional scope `notes`. |
| `newsletter.competitors` | Named competitors: a `name`, the four-letter SERFF tracking-number `prefixes` that identify their filings, and an optional `note`. |
| `newsletter.sourceGroups` | Optional. Maps a source label in the evidence ledger to the group shown in the reader, for example a subsidiary to its parent. |
| `newsletter.researchLinks` | Optional reference lines for the agent's research list. |
| `newsletter.tracking` | Extra rows for the About page's "What we track"; lane topics, states and cadence are added from the fields above. |

`node tools/configure.mjs` renders the agent's operating package in
[desk/](code/apps/app-competitor-filing-newsletter/desk/) with these values (charter,
tracking specification, editorial rules, evidence contract, one specification per
lane, and the roster query) and writes the copies the worker and the reader use.
Every build stops while a field is still `REPLACE_ME` or a copy is stale.

### How filings reach an issue

The roster query finds every filing with a submission, a decision, an objection
letter or an objection response in the issue window, with the end date excluded.
Each lane keeps the candidates whose type of insurance is one of the lane's `toi`
codes and whose product name or filing description matches one of its
`keywords`, leaving out the customer's own filings. The agent then reads each
candidate's documents and keeps only filings that change that lane's own
coverage, wording, rating or eligibility. Named competitors are priorities, not a
whitelist: other carriers' filings still appear after them.

## Troubleshooting

- **A lane is always quiet.** Search a known filing in Effective's filings search
  and compare its type of insurance, product name and description with the lane's
  `toi` codes and `keywords`. Surplus-lines carriers file little publicly.
- **The archive shows "Invalid draft".** The edition's Markdown failed the
  reader's checks, listed under it: usually a count in **Week counts** that does
  not match the evidence ledger. Ask the agent to fix the draft and save it again
  under the same issue number.

The [developer README](code/apps/app-competitor-filing-newsletter/README.md) covers the
code layout, the tools and the API routes.

## Verification and license

On December 21, 2026, the UI's tests, its TypeScript check and lint, and the
Python tests of the archive and the agent's tools passed; a release bundle was
built from a filled-in copy; and the local demo was opened. A configured copy
also ran as a private preview in an Effective workspace, where live SERFF
queries, saving a draft, and publishing it and returning it to draft worked. The
agent's own weekly run in a published app has not been checked.

The example is MIT licensed. Dependencies retain their own licenses.

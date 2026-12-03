# Underwriting Desk

An underwriting desk for a program run on Effective: submissions as a list by
who acts next, the answers the program still needs (with what the broker's
documents proposed for each), the referrals its rules raise and their
sign-offs, the price, quotes, binds and declines, the documents, and the
submission's log.

The program decides. Your rules, questions, roles and rating live in your own
RSL guideline program in Effective; the desk reads them from each submission
(`/api/v2/insurance/underwriting/submissions`) and writes the underwriter's
answers, quotes and decisions to the submission's log. The desk works without
changes; `ui/src/customer.js` only names it, limits it to your programs and
labels their roles and outcomes.

## What your workspace needs

- Underwriting turned on, and your guideline program released and quoted by
  the workspace. **Program → Ready to work** in the desk lists each condition
  and who can fix it (`/insurance/underwriting/programs/{id}/readiness`).
- The desk's users bound to the program's roles. A person with no role can read
  the desk but not answer, sign off or decide.
- The capabilities in `manifest.json`: `records:write` (submissions),
  `raters:view` (programs, roles, the contract, the log) and `raters:run`
  (sign-offs, written to the log).

## Set it up

Everything that differs between customers is in `ui/src/customer.js`. Every
field has a default that works:

| Field | What it does |
| --- | --- |
| `name`, `tagline` | The desk's name, in the sidebar and the browser tab, and the line under it (default: the chosen program's name). |
| `line` | The line of business in a sentence, such as `'restaurant general liability'`. Null leaves it out. |
| `programs` | `[{ id, name }]`: your RSL programs. Empty (the default) lists every guideline program the person can read. |
| `defaultProgramId` | The program the desk starts on. Null takes the first in `programs`, or, when `programs` is empty, the program of the latest submission. |
| `roleLabels` | How the program's roles read: `{ uw: 'Underwriter', sup: 'Supervisor' }`. Unlabelled roles read as their names. |
| `outcomeLabels` | How the program's outcomes read: `{ premium: 'Premium' }`. |
| `priceOutcome`, `currency` | The outcome shown as the price in lists and on quotes (default `premium`), and its currency (default `USD`). |
| `insuredPlaceholder`, `controlNumberPlaceholder` | Placeholders on the new-submission form. |

The app's ID is its folder's name, `apps/<app ID>/`; `manifest.json` `id` must
match it. Nothing else names the ID.

## Deploy a change

From your app's checkout, commit and push, then deploy:

```bash
git commit -am "Set up the desk" && git push origin HEAD:main
node apps/<app ID>/deploy.mjs
```

`deploy.mjs` builds the pushed commit with `build-release.mjs` (it installs the
locked dependencies, runs the tests and type check, and builds the UI), uploads
the bundle, deploys it live and prints the desk's address. To try a branch
first, push it and run `node apps/<app ID>/deploy.mjs --preview <branch>`; the
live desk stays as it is.

It signs in with `EFFECTIVE_API_KEY`, an Effective API key that can publish the
app, at `EFFECTIVE_API_URL` (default `https://effectiveai.app`). Without them it
uses the Effective CLI's current profile in `~/.effective/config.json`. It sends
the key only to that API and its Git server, never to the upload URL. A new
bundle's assets can take a minute or two to be served; when the assets check is
the only one that fails, it deploys again after 90 seconds, up to four times.

## Run it locally

```bash
cd apps/<app ID>/ui
pnpm install --frozen-lockfile
pnpm demo        # the desk on a made-up program, in your browser
pnpm test
pnpm exec tsc
```

`pnpm demo` answers every call from the made-up program in `ui/src/demo/`. It
needs no Effective account and sends nothing. Production builds leave the
sample out.

## How it calls Effective

Reads, and the uploads a document takes, go through the platform's own `/api/v2`
passthrough as the signed-in person (`api()` in `ui/src/lib/desk.js`). The
underwriting writes (create, values, proposals, extraction, quote, bind,
decline, and sign-offs on the log) need an `Idempotency-Key` header, which that
passthrough does not carry. The UI sends those to this app's worker instead,
`POST /api/desk/write` (`write()` in `desk.js`), and the worker sends them on to
the API with the key (`worker/app_backend.py`). The worker takes only the
writes the desk makes, listed in `WRITES`.

This is an Apps v2 application. Its UI is a static React + Vite build, and its
Python backend is deployed as an isolated Cloudflare Worker with dedicated D1
and R2 resources.

## Structure

```
ui/                       # React + Vite UI
  src/customer.js         # Who the desk is for
  src/lib/desk.js         # Every call the desk makes to Effective
  src/pages/              # Submissions, one submission, referrals, program, settings
  src/demo/               # The made-up program for pnpm demo
worker/
  app_backend.py          # The write route and its allowlist
mcp/
  tools.json              # MCP tool catalog (empty)
manifest.json             # App catalog metadata and capabilities
app.yaml                  # Apps v2 runtime contract and release shape
build-release.mjs         # Builds the release bundle from HEAD
deploy.mjs                # Builds, uploads and deploys
```

In a published app, `AppAuthGate` redirects through your workspace's normal
Effective sign-in and SSO, verifies `apps:run`, and exchanges a single-use PKCE
code for a 12-hour app bearer. The user's identity token never reaches the
app's origin. `apiFetch()` in `ui/src/lib/api.ts` attaches the bearer only to
the app's own origin and reacquires it when required. Signing out of Effective
or losing `apps:run` stops new app sign-ins at once, but a bearer already
issued stays valid until it expires.

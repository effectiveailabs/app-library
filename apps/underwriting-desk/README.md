# Underwriting Desk

A desk for underwriters to work broker submissions on a program run in Effective. The documents the broker sends are read for the program's answers. The underwriter accepts or corrects them, signs off the referrals the program's rules raise, and quotes, binds or declines. Every step is written to the submission's log, as the person who took it. For underwriting teams and the program owners who set them up.

The desk decides nothing itself. Your questions, rules, roles and rating live in your own guideline program in Effective, and the desk reads them from each submission, so it works with any program as it is. Its name, programs, and role and outcome labels can be set in one file, `ui/src/customer.js`.

[Install it on your workspace](#install-it-on-your-workspace) with one command, or [run the sample](#run-the-sample) first on a made-up program, with no account.

![The submissions list for a made-up restaurant general liability program, by who acts next](images/submissions.png)

| One submission, referred | Read from the documents |
| --- | --- |
| ![A referral waiting for a manager's sign-off, beside the program's price](images/referral.png) | ![Values the documents gave, each with the text it was read from](images/proposals.png) |
| **The program** | **History** |
| ![Whether the program is ready, its roles, decisions and outcomes](images/program.png) | ![Every answer, sign-off and act in the submission's log](images/history.png) |

The screenshots show the synthetic sample: every company, broker, document and number in them is made up, and so is the program.

## What it does

- **Submissions:** every submission on the program, grouped by where it stands (needs information, in review, referred, ready, declined, bound), with its premium and the next step in words.
- **A submission:** the answers the program still needs, with what the documents proposed and the text each was read from. Accept a proposal, dismiss it, choose between documents that disagree, or enter your own. A submission is read with the release of the program it was made on. **Change a value** sets any of the program's inputs, including one it isn't asking for now.
- **Referrals:** the sign-offs the program's rules wait on, across all submissions. Someone holding the role a referral names approves or declines it, with a reason.
- **Decisions:** quote once the program is ready, bind a quote that still stands, or decline. Each button is enabled for people holding the role the program's act names, and the API checks every decision again.
- **Documents and history:** upload the broker's files and read them again, and see every entry in the submission's log.
- **Program:** whether the program is ready to work, with what is missing and who can fix it, its roles and who holds them, and what it computes.

## Run the sample

The local sample needs Node.js 20 or later and pnpm 9. It answers every call the desk makes from a made-up program and seven made-up submissions, in your browser. It needs no Effective account, API key or network beyond loading the page.

From the root of the App Library repository:

```sh
cd apps/underwriting-desk/code/apps/app-underwriting-desk/ui
pnpm install --frozen-lockfile
pnpm demo
```

Open the address it prints (by default `http://127.0.0.1:5173/teamapps/app-underwriting-desk/`). The sample's program is the fictional Acme Restaurant GL, and you hold its Underwriter and Manager roles. You should see:

- **Submissions** lists five open submissions: one referred, one in review, one needing information and two ready. **All** adds one declined and one bound.
- **Blue Heron Café** waits on a manager's sign-off for its $2M limit. Approve it with a reason, then **Quote** and **Bind q1**: it moves to Bound.
- **Harborview Kitchen LLC** shows seven values read from its application. **Accept all** starts its log and prices it.
- **Grand Hall Banquets** is outside appetite: it has more than 300 seats.
- **New submission** creates one, and **Change a value** answers the program's inputs.

The sample's program and data are in [src/demo](code/apps/app-underwriting-desk/ui/src/demo/). Change them and reload. A reload starts the sample again: it saves nothing and sends nothing.

## Install it on your workspace

You need:

- Node.js 20 or later, Git, and pnpm 9 (`corepack enable && corepack prepare pnpm@9 --activate`).
- An Effective API key that can build and publish apps (App Build and App Publish). The Effective CLI's signed-in profile works too.
- Underwriting turned on, and your guideline program released and quoted on the workspace's underwriting desk.

Then, from any folder:

```sh
git clone https://github.com/effectiveailabs/app-library.git
export EFFECTIVE_API_KEY=<your Effective API key>
node app-library/apps/underwriting-desk/install.mjs
```

The installer creates the app `app-underwriting-desk` on your workspace, clones its source repository into `./app-underwriting-desk`, puts the desk's code in it, commits and pushes, then builds and deploys it. It prints the desk's address when it is live, after a few minutes. The desk works without changes: it lists every guideline program you can read and opens on the one with the latest submission.

Then bind the desk's users to the program's roles in Effective. Without a role a person can read the desk but not answer or decide. The desk's **Program** page lists anything the workspace still needs and who can fix it.

| Option | What it does |
| --- | --- |
| `--app-id <id>` | The app's ID, which becomes part of its address (default `app-underwriting-desk`): `app-` and lowercase letters, digits and hyphens. |
| `--title "<title>"` | Its title in Effective and on the desk (default `Underwriting Desk`). |
| `--dir <path>` | Where to keep your checkout (default `./<app ID>`). |
| `--preview <branch>` | Deploy to a preview of that branch and leave the live desk as it is. |
| `--update` | Take this version of the desk, keeping your `ui/src/customer.js`. |

If your workspace's API is not at `https://effectiveai.app`, set `EFFECTIVE_API_URL` too. The key goes only to that API and its Git server.

### Change the desk

Your checkout is where you change it. Edit `apps/<app ID>/ui/src/customer.js` (see [Configuration](#configuration)), then commit, push and deploy:

```sh
cd app-underwriting-desk
git commit -am "Set up the desk" && git push origin HEAD:main
node apps/app-underwriting-desk/deploy.mjs
```

`deploy.mjs` builds the pushed commit (it installs the locked dependencies, runs the tests and type check, and builds the UI), uploads it and deploys it live. Add `--preview <branch>` to try a pushed branch first.

### Take a newer version

Pull this repository, then run the installer again with `--update`. It replaces the desk's code in your checkout, keeps your `customer.js`, and deploys:

```sh
git -C app-library pull
node app-library/apps/underwriting-desk/install.mjs --update
```

Changes you made to other files in the desk are replaced; keep them on a branch and merge them back.

### What it declares

The app declares `records:write` (underwriting submissions), `raters:view` (programs, roles, the contract and the log) and `raters:run` (sign-offs, written to the log) in `manifest.json`.

## Configuration

Everything that differs between customers is in `apps/<app ID>/ui/src/customer.js` in your checkout. Every field has a default that works; set only what you want to change:

| Field | What it is |
| --- | --- |
| `name`, `tagline` | The desk's name, in the sidebar and the browser tab, and the line under it (default: the program's name). |
| `line` | The line of business in a sentence, such as `'restaurant general liability'`. |
| `programs` | `[{ id, name }]`: your guideline programs, by their IDs in Effective. Empty (the default) lists every guideline program the person can read. |
| `defaultProgramId` | The program the desk opens on. Null takes the first in `programs`, or, when `programs` is empty, the program of the latest submission. |
| `roleLabels` | How the program's roles read: `{ uw: 'Underwriter', manager: 'Manager' }`. Unlabelled roles read as their names. |
| `outcomeLabels` | How the program's outcomes read: `{ premium: 'Premium' }`. |
| `priceOutcome`, `currency` | The outcome shown as the price in lists and on quotes, and its currency. |
| `insuredPlaceholder`, `controlNumberPlaceholder` | Placeholders on the new-submission form. |

Keep your documents and data out of the app: the desk reads them from Effective.

## How it calls Effective

Reads, and document uploads, go through the platform's `/api/v2` passthrough as the signed-in person. Several underwriting writes need an `Idempotency-Key` header, which that passthrough does not carry:

- creating a submission, setting values, accepting or dismissing proposals, and starting an extraction
- quoting, binding and declining
- sign-offs on the log

The UI sends those writes to the app's own worker, `POST /api/desk/write`, which sends them on to the API with the key. The worker takes only the writes the desk makes (`WRITES` in `worker/app_backend.py`).

The [developer README](code/apps/app-underwriting-desk/README.md) covers the code layout and the Apps v2 runtime.

## Troubleshooting

- **"You hold no role on this program."** A program manager binds you to one of its roles in Effective. Until then the desk is read-only.
- **The desk opens on the wrong program.** Set `programs` and `defaultProgramId` in `ui/src/customer.js`, or choose one in **Settings**.
- **A new submission shows nothing to answer.** The program asks its questions once the submission's log starts. Add the broker's documents and **Read again**, or answer the required inputs the desk offers.
- **The price shows a dash.** Set `priceOutcome` to one of the outcomes the program computes; **Program** lists them.
- **A write fails with "This workspace keeps the program's rulings to a person in Effective."** The workspace keeps rulings to people signed in to Effective itself; rule on that submission in Effective.
- **The installer says the ID is taken.** Another app has it, perhaps one you cannot see. Choose another with `--app-id`.
- **`deploy.mjs` says HEAD is not the pushed branch.** Commit and push first: it deploys only what your app's Git server holds.
- **The build says `manifest.json` `id` must be the app folder's name.** The installer sets both. If you move or copy the desk, set `id` in `manifest.json` to its folder's name, `apps/<app ID>/`.
- **A deploy fails its assets check.** A new bundle's files can take a minute or two to be served, so `deploy.mjs` deploys again on its own, up to four times. If it still fails, run it again a few minutes later.

## Verification and licenses

Verified on December 4, 2026 with Node.js 24 and pnpm 9.12. From the `ui` directory, `pnpm test` (19 tests), `pnpm exec tsc` and `pnpm exec vite build` pass, and `pnpm demo` serves the screens shown above from the synthetic sample. In the sample, a referral was signed off, quoted and bound.

On an Effective workspace with a released guideline program, `install.mjs --preview` installed the desk into the app's repository, built it and deployed it, and the desk opened on the program with no changes to `customer.js`. A second run with `--update` kept a committed `customer.js` change and deployed it. The desk was also run there on a test submission:

- create the submission and upload a document
- read it and accept the proposals
- correct a value and decline

Reads, the program's readiness, roles and log were checked on its live submissions. Not verified on a workspace: creating a new app with the installer, a live (non-preview) deployment, and quoting, binding and referral sign-offs, which the sample exercises.

The desk's source is MIT licensed. React, TanStack Query and Router, Radix UI, Tailwind CSS, Vite, sonner, lucide-react and the other packages in `ui/package.json` are installed as separately licensed dependencies. The Effective Apps SDK is installed from its published npm package and retains its own terms. The Geist fonts are installed from Fontsource under the SIL Open Font License 1.1. This repository does not vendor dependency source or fonts.

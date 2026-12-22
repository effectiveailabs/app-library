# Document Compare

Upload two PDFs and see every change between them. Made for underwriting, product
and compliance teams comparing policy forms, it works with any PDF that has readable
text. An agent explains what each change means for coverage and can add context
from SERFF filings.

![Two editions of a fictional form side by side with the changes highlighted](images/visual.png)

| Past comparisons | Redline |
| --- | --- |
| ![List of comparisons with change counts](images/home.png) | ![Deleted and added text in one document](images/redline.png) |
| **Each change, explained** | **Summary** |
| ![Changes in context with the agent’s coverage notes](images/context.png) | ![Table of changes with type and coverage effect filters](images/summary.png) |
| **Coverage impact** | |
| ![The agent’s overall classification and reasons](images/coverage-impact.png) | |

## Clone the source

```sh
git clone https://github.com/effectiveailabs/app-library.git
cd app-library
```

From here, [run the sample](#run-the-sample) or [publish your own copy](#publish-your-own-copy).

## Run the sample

Requires Node.js 20 or later, pnpm 9 and Python 3.10 or later. The sample runs locally
with fictional forms and needs no Effective account. The first two commands install
PyMuPDF, which reads and draws the PDFs.

```sh
cd apps/document-compare/code/apps/app-document-compare
python3 -m venv .venv
.venv/bin/pip install -r demo/requirements.txt
cd ui
pnpm install --frozen-lockfile
pnpm demo
```

Open the URL printed by `pnpm demo`. It lists three comparisons:

- **HL 21 40, 2024 and 2026 editions**: five changes, with the agent’s analysis in
  the Context, Summary, Coverage Impact and Filing Context tabs.
- **HL 24 07 and NP 88 12**: two different forms, compared as whole texts.
- **HL 24 07 and its filed copy**: identical documents.

Click **New Comparison** to try your own PDFs. To change the samples, edit
[sample_documents.py](code/apps/app-document-compare/demo/sample_documents.py) and
restart. Ctrl+C stops the sample and discards everything, including your uploads.
The agent and SERFF are not part of the local sample.

## Publish your own copy

You need App Build and App Publish in your Effective workspace. You and your team need
App Run to open the app. The release requests `serff:view`, which the agent uses to
read filings.

1. **Create the app.** Start a general chat with **General Agent** in your workspace.
   Ask it to create a full Apps v2 app with ID `app-document-compare` and replace its
   starter files with [the example source](code/apps/app-document-compare/) from App
   Library. If the ID is taken, pick another `app-` ID and use it in both the
   destination folder `apps/<app ID>/` and `manifest.json`. Use that ID in the
   commands below. If the agent needs a source attachment, run this from the App
   Library checkout and attach the ZIP to the chat.

   ```sh
   git archive --format=zip --output=document-compare.zip \
     HEAD:apps/document-compare/code/apps/app-document-compare
   ```

2. **Preview.** In the Effective session, have the agent run:

   ```sh
   app install-deps app-document-compare
   app check app-document-compare
   app save app-document-compare --message "Set up Document Compare"
   app publish app-document-compare --preview
   ```

   Open the preview, sign in and compare two PDFs.

3. **Publish.** When ready, ask the agent in the same chat to run
   `app publish app-document-compare` and return the live link. See
   [Build an app in Effective](https://docs.effectiveai.app/guides/apps/build-in-effective)
   for sharing the live app with your team.

Everyone who can open the app sees every comparison in it. Only the person who made a
comparison can delete it. The app stores the page images and text of each comparison
until it is deleted, and removes the uploaded PDFs once they are compared.

Agent chats and live SERFF calls are billed under your Effective plan.

## Configuration

None is required. To change the app’s catalog name, description or icon, edit
`manifest.json`; the heading is in `ui/src/features/home/Home.tsx`. The limits are
10 MB per PDF (`MAX_PDF_BYTES` in `worker/app_backend.py`) and 150 pages (`MAX_PAGES` in
`worker/pdf.py`).

## Using the agent

Open a chat with the app and ask, for example:

- “What changed in the new assault exclusion?”
- “Analyze what these changes mean for coverage.”
- “Write a summary of this comparison for a broker.”
- “Which states approved this edition?”

The agent’s coverage analysis is saved to the comparison, where your team can see it.
Have someone review it before you rely on it.

## Known limits

- The app compares text. It does not detect changes in images, signatures or layout, and
  text that moved shows as a deletion and an addition.
- Scanned PDFs need text recognition (OCR) first.
- Blank pages and copyright cover sheets are left out. The viewer lists them.
- The agent reads the text of filings but cannot open a filed form’s PDF. To compare
  filed forms, download both PDFs and upload them.

## Troubleshooting

- **“… has no readable text.”** The PDF is a scan. Run OCR on it and upload it again.
- **Almost everything is marked as changed.** The page breaks probably differ. Compare
  the documents again with **These are two different forms** ticked.
- **A comparison did not finish.** After 30 minutes it shows as failed. Delete it and
  upload the documents again; if it happens again, check the app’s job logs.
- **`pnpm demo` stops with “No module named 'fitz'”.** Install `demo/requirements.txt` as
  shown above, or set `PYTHON` to an interpreter that has PyMuPDF.

The [developer README](code/apps/app-document-compare/README.md) covers the code layout,
data and API routes.

## Verification and license

On December 21, 2026, the backend's 14 tests, the interface's 20 tests, the TypeScript
check and the release build passed. The local sample ran with uploads, failures and
deletion checked in a browser, and the backend's routes and tools ran in Cloudflare's
local Python Workers runtime.

The same day, a copy was previewed and published on an Effective workspace. It compared
two editions of a form, two different forms and a pair that differed by one number, and
refused a PDF without text. Each took about 20 seconds. The app's agent analyzed a
comparison, searched live SERFF data, quoted a filing and saved both results to the app.
That test led to small layout and agent instruction fixes, which were checked locally but
not published again. Deleting was checked only locally. The screenshots come from the
local sample, which includes example agent analysis.

The example is MIT licensed. Dependencies retain their own licenses. PyMuPDF, which
Effective’s job environment provides and the local sample installs, is available under the
GNU AGPL v3 or a commercial license from Artifex.

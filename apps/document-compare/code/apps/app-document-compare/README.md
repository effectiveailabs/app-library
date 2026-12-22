# Document Compare

Upload two PDFs and see every change: highlighted pages side by side, a redline,
a line-by-line diff and a table you can filter. An agent explains the changes and
their effect on coverage. The app needs no configuration.

## Run the sample locally

```bash
python3 -m venv .venv
.venv/bin/pip install -r demo/requirements.txt
cd ui
pnpm install --frozen-lockfile
pnpm demo
```

`pnpm demo` runs the real Python backend (`demo/server.py`) with fictional forms
(`demo/sample_documents.py`) and the interface's dev server, both on 127.0.0.1.
It uses `.venv` when there is one; set `PYTHON` to use another interpreter. You can
upload your own PDFs to it. Ctrl+C stops it and discards all data.

## How a comparison runs

1. The interface creates a comparison, uploads each PDF as base64 text and starts it.
   The two files go in separate requests to stay within the Worker's memory.
2. The Worker sends a `compare` job. PyMuPDF is native code that cannot run in the
   Worker; the job's environment has it installed.
3. The job reads the text, leaves out blank pages and copyright cover sheets, compares the
   rest, draws every page at 150 dpi, saves the results and removes the two PDFs.
4. The interface checks every two seconds until the comparison is complete or failed.

The job can safely run again: it writes the same files and change IDs each time.

Pages are compared one to one unless **These are two different forms** is ticked, which
compares each document as one text.

## Data

| Where | What |
| --- | --- |
| D1 `comparisons` | Names, status, counts, who made it, and the agent's coverage and filing analysis. |
| D1 `change_annotations` | The agent's explanation and coverage effect for each change. |
| R2 `comparisons/<id>/` | The diff, the page images and, until the job ends, the two PDFs. |

Everyone who can open the app sees every comparison, and anyone's agent chat can save
analysis to one. Only the person who made a comparison can delete it.

## Routes

| Route | Purpose |
| --- | --- |
| `GET /api/comparisons` | List comparisons, newest first (up to 200). |
| `POST /api/comparisons` | Create one from `name_a`, `name_b` and `full_text`. |
| `PUT /api/comparisons/<id>/documents/<a or b>` | Upload one PDF, as base64 text, up to 10 MB. |
| `POST /api/comparisons/<id>/start` | Start the job. |
| `GET /api/comparisons/<id>` | One comparison with its diff and analysis. |
| `GET /api/comparisons/<id>/pages/<a or b>/<page>` | A page image; `?clean=1` leaves out the highlights. |
| `DELETE /api/comparisons/<id>` | Delete a comparison and its files. |

## Structure

```
ui/                 # React + Vite interface
worker/
  app_backend.py    # Routes, tool dispatch and the job entry point
  store.py          # Database and file storage
  diff.py           # Which pages count, and the comparison itself
  pdf.py            # Reads and draws pages (jobs only)
  compare_job.py    # The compare job
  tools.py          # The agent's tools
  serff.py          # Read-only SERFF access
  migrations/       # Database schema
agent/              # The app's agent
mcp/tools.json      # The agent's tool catalog
demo/               # Local sample
tests/              # Backend tests
```

## Checks

```bash
.venv/bin/python -m unittest discover tests
cd ui && pnpm test && pnpm exec tsc && pnpm lint
```

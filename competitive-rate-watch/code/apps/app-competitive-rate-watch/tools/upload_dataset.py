#!/usr/bin/env python3
"""Replace the app's filing dataset with a local JSON file.

Run in an Effective session shell (it uses `app call`, which acts as you):
  python3 tools/upload_dataset.py <dataset.json>
You must be the app's dataset admin (POST /api/admin/claim makes the first caller admin).
"""
import json
import os
import subprocess
import sys
import uuid

APP = os.path.basename(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
PART = 60_000  # one shell argument must stay under 128 KB

text = open(sys.argv[1], encoding='utf-8').read()
data = json.loads(text)
assert isinstance(data.get('f'), list) and data.get('brands'), 'not a Rate Watch dataset'
parts = [text[i:i + PART] for i in range(0, len(text), PART)]
upload = uuid.uuid4().hex[:16]
print(f'{len(data["f"])} filings, {len(text)} chars, {len(parts)} parts, upload {upload}')
for i, part in enumerate(parts):
    body = json.dumps({'uploadId': upload, 'index': i, 'total': len(parts), 'text': part})
    out = subprocess.run(['app', 'call', APP, 'POST', '/api/admin/dataset', '--data', body],
                         capture_output=True, text=True)
    print(i, out.returncode, (out.stdout or out.stderr).strip()[:400])
    if out.returncode:
        sys.exit(1)

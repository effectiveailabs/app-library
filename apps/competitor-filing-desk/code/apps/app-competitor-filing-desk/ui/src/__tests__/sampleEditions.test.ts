import { expect, test } from 'vitest';
import { parseEdition } from '../lib/edition';

// The demo's sample issues (demo/sample_editions) must pass the reader's own edition checks,
// or `pnpm demo` shows them as invalid drafts.
const samples = import.meta.glob<string>('../../../demo/sample_editions/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
});

test('the demo has sample issues', () => {
  expect(Object.keys(samples)).toHaveLength(2);
});

test.each(Object.entries(samples))('%s is a valid edition', (file, content_md) => {
  const parsed = parseEdition({
    id: 1,
    issue_number: Number(file.match(/issue-(\d+)/)?.[1]),
    title: file,
    status: 'draft',
    content_md,
    html_artifact_id: null,
    cb_path: null,
    sent_at: null,
    created_at: '2026-12-14T12:00:00Z',
  });
  expect(parsed.laneCounts).toHaveLength(3);
});

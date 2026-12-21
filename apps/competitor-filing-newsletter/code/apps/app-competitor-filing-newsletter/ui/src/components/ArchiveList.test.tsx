import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';
import { useEditions } from '../lib/queries';
import type { Edition } from '../lib/types';
import { ArchiveList } from './ArchiveList';

vi.mock('../lib/queries', () => ({ useEditions: vi.fn() }));

const evidence = `**Week counts:** 0 new filings · 0 dispositions · 0 new objection letters · 0 objection threads resolved
Overlap: 0 filings submitted and disposed in this window.

### Filing activity

### Cited filings

### Evidence ledger

\`\`\`json
{"schema_version":1,"items":[]}
\`\`\``;

const editions: Edition[] = [
  {
    id: 1,
    issue_number: 1,
    title: 'Both lanes',
    status: 'published',
    content_md: `---
lanes: ["liquor-bars", "security-gl"]
---
# Both lanes
## Issue #1 · September 1, 2026
### Lead stories
1. **One archive record.**
${evidence}`,
    html_artifact_id: null,
    cb_path: null,
    sent_at: null,
    created_at: '2026-09-01T00:00:00Z',
  },
];

beforeEach(() => {
  vi.mocked(useEditions).mockReturnValue({
    data: editions,
    isLoading: false,
  } as ReturnType<typeof useEditions>);
});

test('filters one archive by explicit edition lanes without duplicating an issue', () => {
  render(<ArchiveList onOpen={vi.fn()} />);
  expect(screen.getAllByText(/One archive record/)).toHaveLength(1);

  fireEvent.click(screen.getByRole('button', { name: 'Liquor & bars' }));
  expect(screen.getAllByText(/One archive record/)).toHaveLength(1);

  fireEvent.click(screen.getByRole('button', { name: 'Security services GL' }));
  expect(screen.getAllByText(/One archive record/)).toHaveLength(1);
});

test('isolates an invalid draft without crashing valid archive rows', () => {
  vi.mocked(useEditions).mockReturnValue({
    data: [
      ...editions,
      {
        ...editions[0],
        id: 2,
        issue_number: 2,
        title: 'Broken draft',
        status: 'draft',
        content_md: '# Missing contracts',
      },
    ],
    isLoading: false,
  } as ReturnType<typeof useEditions>);

  render(<ArchiveList onOpen={vi.fn()} />);
  expect(screen.getByText(/One archive record/)).toBeInTheDocument();
  expect(screen.getByText('Invalid draft · Issue #2')).toBeInTheDocument();
});

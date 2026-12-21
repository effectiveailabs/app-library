import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from '@tanstack/react-router';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { vi } from 'vitest';
import { EditionReader } from '../components/EditionReader';
import type { Edition } from '../lib/types';
import { router } from '../router';

const fetchSpy = vi.spyOn(globalThis, 'fetch');
window.scrollTo = vi.fn();

// Render through `<RouterProvider>` so route components can use
// `<Link>`, `useNavigate()`, etc. without falling over with
// "useRouter must be used inside a <RouterProvider>".
function renderWithProviders() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

test('renders the masthead and nav', async () => {
  fetchSpy.mockResolvedValue(
    new Response(JSON.stringify([]), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    }),
  );
  renderWithProviders();
  expect(
    await screen.findByRole('button', { name: 'Harborline Specialty Filing Newsletter' }),
  ).toBeInTheDocument();
  expect(
    screen.getByText('Liquor & bars · Security services GL · Childcare abuse & molestation'),
  ).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Latest' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Archive' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'About' })).toBeInTheDocument();
  expect(fetchSpy).toHaveBeenCalledTimes(1);
  expect(fetchSpy.mock.calls[0]?.[0].toString()).toContain('/api/editions');
});

test('reader retains raw filing appendices for Filings while hiding them from Article', () => {
  const item = {
    id: 'test-source',
    event_id: 'test-event',
    lane: 'liquor-bars',
    source_kind: 'filing',
    filing_tracking_number: 'TEST-123456789',
    event_type: 'new filing',
    event_date: '2026-09-01',
    market_regime: 'admitted',
    evidence_role: 'market',
    source_label: 'Example insurer',
    summary: 'Test filing submitted.',
    provenance: { retrieved_at: '2026-09-02' },
  };
  const homeItem = {
    ...item,
    id: 'home-source',
    event_id: 'home-event',
    lane: 'security-gl',
    filing_tracking_number: 'HOME-123456789',
    source_label: 'Example security GL insurer',
    summary: 'Test security GL filing submitted.',
    state: 'TX',
  };
  const edition: Edition = {
    id: 1,
    issue_number: 1,
    title: 'Local rendering fixture',
    status: 'draft',
    content_md: `---
lanes: ["liquor-bars", "security-gl", "childcare-abuse"]
---
# Local rendering fixture
## Issue #1 · September 1, 2026
**Week counts:** 2 new filings · 0 dispositions · 0 new objection letters · 0 objection threads resolved
Overlap: 0 filings submitted and disposed in this window.

### Lead stories
1. **Local story one.**
    Test filing submitted. TEST-123456789
2. **Local story two.**
    Compact supporting detail.
3. **Local story three.**
    Compact supporting detail.
4. **Local story four.**
    Compact supporting detail.
5. **Local story five.**
    Compact supporting detail.

### Market research
Two observed research releases are shown separately from filing counts.

### Regulatory friction
No unresolved friction was identified in this fixture.

### Lane activity
| Geography | Activity |
| --- | --- |
| Nationwide | One cyber filing event |

### Coverage details
This visible, collapsible section states the issue limitations.

### Filing activity
- new filing: TEST-123456789 — Example insurer · NY — Test filing submitted.
- new filing: HOME-123456789 — Example security GL insurer · TX — Test security GL filing submitted.
### Cited filings
- TEST-123456789 — Test filing submitted.
- HOME-123456789 — Test security GL filing submitted.
### Evidence ledger
\`\`\`json
${JSON.stringify({ schema_version: 1, items: [item, homeItem] })}
\`\`\``,
    html_artifact_id: null,
    cb_path: null,
    sent_at: null,
    created_at: '2026-09-02T00:00:00Z',
  };
  render(<EditionReader edition={edition} />);
  expect(screen.getByRole('heading', { name: /Liquor & bars · All states/i })).toBeInTheDocument();
  expect(
    screen.getByRole('heading', { name: /Security services GL · All states/i }),
  ).toBeInTheDocument();
  const quietPanel = screen
    .getByRole('heading', { name: /Childcare abuse & molestation · All states/i })
    .closest('section');
  expect(quietPanel).not.toBeNull();
  expect(within(quietPanel!).getByText('No new filings or state actions this week.')).toBeVisible();
  expect(within(quietPanel!).queryAllByRole('button')).toHaveLength(0);
  expect(screen.queryByRole('button', { name: 'Market evidence' })).not.toBeInTheDocument();
  const digest = screen.getByText('This week in 30 seconds').parentElement;
  expect(digest?.querySelectorAll('ol > li')).toHaveLength(5);
  expect(screen.getByRole('heading', { name: 'Filing highlights' })).toBeInTheDocument();
  expect(screen.queryByText('Counts may overlap.')).not.toBeInTheDocument();
  expect(screen.queryByText(/^Dispositions:/)).not.toBeInTheDocument();
  expect(
    screen.queryByText(/visible, collapsible section states the issue limitations/i),
  ).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /Coverage details.*scope and limitations/i }));
  expect(
    screen.getByText(/visible, collapsible section states the issue limitations/i),
  ).toBeVisible();
  expect(screen.queryByText(/schema_version/)).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Filings' }));
  expect(screen.getByText('2 events · 2 filings')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /TEST-123456789/ })).toHaveAttribute(
    'href',
    'https://harborline.example.invalid/filing/TEST-123456789',
  );
  expect(screen.getByText('Test filing submitted.')).toBeInTheDocument();
  const homePanel = screen
    .getByRole('heading', { name: /Security services GL · All states/i })
    .closest('section');
  expect(homePanel).not.toBeNull();
  fireEvent.click(within(homePanel!).getByRole('button', { name: '1 new filings' }));
  expect(
    screen.getByRole('button', { name: 'Security services GL', pressed: true }),
  ).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /HOME-123456789/ })).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: /TEST-123456789/ })).not.toBeInTheDocument();
  fireEvent.click(within(homePanel!).getByRole('button', { name: '0 dispositions' }));
  expect(screen.queryByRole('link', { name: /HOME-123456789/ })).not.toBeInTheDocument();
});

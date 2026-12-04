import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { vi } from 'vitest';
import { App } from '../App';

const dataset = {
  brands: ['Acme Mutual', 'Rival Insurance'],
  companies: ['Acme Mutual Insurance Company', 'Rival Insurance Company'],
  f: [
    [
      'RIVL-1',
      'TX',
      1,
      'Personal Auto',
      'Rate/Rule',
      'd',
      'Approved',
      '2026-09-01',
      '2026-10-02',
      5.2,
      6.1,
      9,
      -2,
      1000,
      50,
      '2026-11-01',
      '2026-11-01',
      'a',
      null,
      null,
      null,
      1,
      0,
    ],
    // Filed, decided and in effect, all inside the feed window.
    [
      'RIVL-2',
      'CA',
      1,
      'Personal Auto',
      'Rate/Rule',
      'd',
      'Approved',
      '2026-10-05',
      '2026-11-01',
      3.0,
      null,
      null,
      null,
      null,
      null,
      '2026-11-10',
      '2026-11-10',
      'a',
      null,
      null,
      null,
      1,
      0,
    ],
  ],
  z: {},
  meta: { today: '2026-11-15', since: '2026-10-01', next: '2026-12-01' },
  config: {
    title: 'Acme Rate Watch',
    marketLabel: 'personal auto',
    sinceYear: '2020',
    trendsFrom: 2021,
    filingUrl: 'https://acme.effectiveai.app/filing/{t}',
    programs: {},
    programFallback: 'Personal auto program',
    searchHint: 'companies with personal auto filings',
    namePlaceholder: 'Acme Mutual',
    emailPlaceholder: 'name@acme.com',
  },
};

// The dataset the mocked API returns; a test can swap it before rendering.
let mockDataset: unknown = dataset;
beforeEach(() => {
  mockDataset = dataset;
});

vi.mock('../lib/api', () => ({
  apiFetch: async (path: string) =>
    new Response(JSON.stringify(path === 'dataset' ? mockDataset : { prefs: {} }), {
      headers: { 'content-type': 'application/json' },
    }),
}));

// One decided filing in the positional layout the refresh job publishes.
function decided(t: string, state: string, change: number, effective: string) {
  return [
    t,
    state,
    1,
    'Personal Auto',
    'Rate/Rule',
    'd',
    'Approved',
    '2024-01-10',
    '2024-02-10',
    change,
    null,
    null,
    null,
    null,
    null,
    effective,
    effective,
    'a',
    null,
    null,
    null,
    1,
    0,
  ];
}

test('shows the change feed under the configured customer and title', async () => {
  // Opened from an alert email link, so the filing panel shows the customer's own context.
  window.history.pushState({}, '', '/?filing=RIVL-1');
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>,
  );
  expect(await screen.findByText('Recent changes')).toBeInTheDocument();
  expect(screen.getByText(/Updated Nov 15/)).toBeInTheDocument();
  expect(screen.getByText('Acme Rate Watch')).toBeInTheDocument();
  // The customer's own context on each change, from brands[0] and the configured start year.
  expect(
    screen.getAllByText('Acme Mutual has no rate change on file in Texas since 2020').length,
  ).toBeGreaterThan(0);
  expect(screen.getByRole('link', { name: /Open in Effective/ })).toHaveAttribute(
    'href',
    'https://acme.effectiveai.app/filing/RIVL-1',
  );
});

test('lists each change to a filing as its own entry, read separately', async () => {
  window.history.pushState({}, '', '/');
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>,
  );
  expect(await screen.findByText('Rival Insurance filed +3.0% in California')).toBeInTheDocument();
  expect(screen.getByText('California approved Rival Insurance +3.0%')).toBeInTheDocument();
  expect(
    screen.getByText('Rival Insurance’s California change is now in effect'),
  ).toBeInTheDocument();
  // The program and SERFF number tell rows about different filings apart.
  expect(screen.getAllByText('Personal Auto · RIVL-2')).toHaveLength(3);
  // RIVL-1: its decision and its effective date; RIVL-2: all three.
  expect(screen.getByText(/5 new since/)).toBeInTheDocument();
  fireEvent.click(screen.getByText('California approved Rival Insurance +3.0%'));
  expect(screen.getByText(/4 new since/)).toBeInTheDocument();
});

test("averages each state's compounded change for the total since the first year", async () => {
  // +10% in Texas in 2025 and +20% in Florida in 2026: the states average to +15%. Averaging each
  // year across states first and then compounding would give +15.5% (shown as +16%).
  mockDataset = {
    ...dataset,
    f: [decided('RIVL-10', 'TX', 10, '2025-06-01'), decided('RIVL-11', 'FL', 20, '2026-03-01')],
  };
  window.history.pushState({}, '', '/');
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>,
  );
  fireEvent.click(await screen.findByRole('button', { name: 'Competitors' }));
  expect(await screen.findByText('+15%')).toBeInTheDocument();
  expect(screen.queryByText('+16%')).not.toBeInTheDocument();
});

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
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
  ],
  z: {},
  meta: { today: '2026-11-15', since: '2026-10-01', next: '2026-12-01' },
  config: {
    title: 'Acme Rate Watch',
    tagline: 'Rival filings, all 50 states + DC',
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

vi.mock('../lib/api', () => ({
  apiFetch: async (path: string) =>
    new Response(JSON.stringify(path === 'dataset' ? dataset : { prefs: {} }), {
      headers: { 'content-type': 'application/json' },
    }),
}));

test('shows the change feed under the configured customer and title', async () => {
  // Opened from an alert email link, so the filing panel shows the customer's own context.
  window.history.pushState({}, '', '/?filing=RIVL-1');
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>,
  );
  expect(await screen.findByText('What changed since your last visit')).toBeInTheDocument();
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

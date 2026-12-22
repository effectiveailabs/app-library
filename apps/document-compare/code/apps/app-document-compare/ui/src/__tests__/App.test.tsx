import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from '@tanstack/react-router';
import { fireEvent, render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { router } from '../router';
import type { ComparisonSummary } from '../types';

const base: ComparisonSummary = {
  id: 'one',
  doc_a_name: 'Mine.pdf',
  doc_b_name: 'Mine revised.pdf',
  change_count: 0,
  additions_count: 0,
  deletions_count: 0,
  modifications_count: 0,
  status: 'complete',
  error: null,
  page_count_a: 1,
  page_count_b: 1,
  created_at: '2026-12-01T00:00:00+00:00',
  can_delete: true,
};
const failed: ComparisonSummary = {
  ...base,
  id: 'two',
  doc_a_name: 'Scan.pdf',
  status: 'failed',
  error: 'Scan.pdf has no readable text.',
  can_delete: false,
};

test('lists comparisons, offers delete only on your own, and explains a failed one', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: URL) =>
      Response.json(
        String(url).endsWith('/two')
          ? { ...failed, diff_data: null, coverage_impact: null, filing_context: null }
          : { comparisons: [base, failed] },
      ),
    ),
  );
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );

  expect(await screen.findByText('Mine.pdf')).toBeInTheDocument();
  expect(screen.getAllByTitle('Delete comparison')).toHaveLength(1);
  // A failed comparison has no changes either, but must never read as identical.
  expect(screen.getAllByText('Identical')).toHaveLength(1);

  fireEvent.click(screen.getByText('Scan.pdf'));
  expect(await screen.findByRole('alert')).toHaveTextContent('Scan.pdf has no readable text.');
});

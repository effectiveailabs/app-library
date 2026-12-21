import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import type { EvidenceItem } from '../lib/types';
import { MarketEvidencePanel } from './MarketEvidencePanel';

const item: EvidenceItem = {
  id: 'market-source',
  event_id: 'market-event',
  lane: 'liquor-bars',
  source_kind: 'artifact',
  artifact_id: '11111111-1111-4111-8111-111111111111',
  artifact_page: 7,
  event_type: 'launch',
  event_date: '2026-09-01',
  market_regime: 'es',
  evidence_role: 'market',
  source_label: 'Program guide',
  summary: 'Observed program launch.',
  provenance: { retrieved_at: '2026-09-02' },
};

test('renders artifact evidence without synthesizing a filing link', () => {
  render(<MarketEvidencePanel items={[item]} lane="all" regime="all" />);
  const link = screen.getByRole('link', { name: /Program guide/ });
  expect(link).toHaveAttribute(
    'href',
    'https://harborline.example.invalid/artifacts/11111111-1111-4111-8111-111111111111?page=7',
  );
  expect(link).not.toHaveAttribute('href', expect.stringContaining('/filing/'));
  expect(screen.getByText(/not a complete market census/)).toBeInTheDocument();
});

test('shows benchmark references separately from observed events', () => {
  render(
    <MarketEvidencePanel
      items={[
        item,
        {
          ...item,
          id: 'benchmark-source',
          event_id: 'benchmark-reference',
          event_type: 'reference',
          evidence_role: 'benchmark',
          source_label: 'Benchmark guide',
        },
      ]}
      lane="all"
      regime="all"
    />,
  );
  expect(screen.getByText('Observed market events')).toBeInTheDocument();
  expect(screen.getByText('References and benchmarks')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /Benchmark guide/ })).toBeInTheDocument();
});

import { Badge } from '@effectiveai/ui';
import { ExternalLink } from 'lucide-react';
import { useMemo } from 'react';
import {
  type FilingLedgerBaseFilter,
  type FilingLedgerEntry,
  type FilingLedgerFilter,
  filingLedger,
  filingLedgerActivityChips,
  filingLedgerFilterLabel,
  filingLedgerStatusChips,
  filingLedgerSubfilters,
  filterFilingLedger,
} from '../lib/citations';
import { evidenceEvents } from '../lib/evidenceLedger';
import type { EvidenceItem, MarketRegime } from '../lib/types';
import type { LaneSelection } from './LaneFilter';
import { FILING_BASE } from './Markdown';

const PRIMARY_FILTERS: FilingLedgerBaseFilter[] = [
  'all',
  'cited',
  'new-filings',
  'dispositions',
  'objections',
];

function primaryFilterFor(filter: FilingLedgerFilter): FilingLedgerBaseFilter {
  if (filter === 'new-objections' || filter === 'resolved-objections') return 'objections';
  if (filter.startsWith('new-source:')) return 'new-filings';
  if (filter.startsWith('disposition-outcome:')) return 'dispositions';
  return filter as FilingLedgerBaseFilter;
}

function entrySubtitle(entry: FilingLedgerEntry): string {
  const parts = [entry.carrier];
  if (entry.note) parts.push(entry.note);
  for (const tag of entry.activityTags) parts.push(tag);
  return [...new Set(parts)].join(' · ');
}

export function CitationsPanel({
  bodyMd,
  activeFilter,
  onFilterChange,
  evidence,
  lane,
  regime,
}: {
  bodyMd: string;
  activeFilter: FilingLedgerFilter;
  onFilterChange: (filter: FilingLedgerFilter) => void;
  evidence: EvidenceItem[];
  lane: LaneSelection;
  regime: 'all' | MarketRegime;
}) {
  const entries = useMemo(
    () =>
      filingLedger(bodyMd, evidence).filter(
        (entry) =>
          (lane === 'all' || entry.lane === lane) &&
          (regime === 'all' || entry.marketRegime === regime),
      ),
    [bodyMd, evidence, lane, regime],
  );
  const competitiveEntries = useMemo(
    () => entries.filter((entry) => !entry.reference && entry.evidenceRole !== 'benchmark'),
    [entries],
  );
  const referenceEntries = useMemo(
    () => entries.filter((entry) => entry.reference || entry.evidenceRole === 'benchmark'),
    [entries],
  );
  const filteredEntries = useMemo(
    () => filterFilingLedger(competitiveEntries, activeFilter),
    [competitiveEntries, activeFilter],
  );
  const activePrimaryFilter = primaryFilterFor(activeFilter);
  const subfilters = useMemo(
    () => filingLedgerSubfilters(competitiveEntries, activePrimaryFilter),
    [competitiveEntries, activePrimaryFilter],
  );
  const eventCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const group of evidenceEvents(evidence)) {
      const event = group[0];
      if (
        event.evidence_role !== 'market' ||
        (lane !== 'all' && event.lane !== lane) ||
        (regime !== 'all' && event.market_regime !== regime)
      )
        continue;
      const filter =
        event.event_type === 'new filing'
          ? 'new-filings'
          : event.event_type === 'disposition'
            ? 'dispositions'
            : event.event_type === 'new objection letter'
              ? 'new-objections'
              : event.event_type === 'resolved objection thread'
                ? 'resolved-objections'
                : null;
      if (filter) counts.set(filter, (counts.get(filter) ?? 0) + 1);
    }
    return counts;
  }, [evidence, lane, regime]);

  if (!competitiveEntries.length && !referenceEntries.length) {
    return (
      <p className="py-8 text-center text-sm text-muted-foreground">No filings in this edition.</p>
    );
  }

  return (
    <div>
      <div className="mb-6">
        <p className="text-center text-sm text-muted-foreground">
          Unified filing list for this issue — weekly activity and cited filings in one place.
        </p>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          {PRIMARY_FILTERS.map((filter) => {
            const filingCount = filterFilingLedger(competitiveEntries, filter).length;
            const eventCount =
              filter === 'objections'
                ? (eventCounts.get('new-objections') ?? 0) +
                  (eventCounts.get('resolved-objections') ?? 0)
                : eventCounts.get(filter);
            const active = activePrimaryFilter === filter;
            return (
              <button
                key={filter}
                type="button"
                onClick={() => onFilterChange(filter)}
                className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                  active
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border bg-card text-muted-foreground hover:bg-muted/60 hover:text-foreground'
                }`}
              >
                {filingLedgerFilterLabel(competitiveEntries, filter)}
                <span className="ml-1.5 font-mono opacity-75">
                  {eventCount === undefined
                    ? filingCount
                    : `${eventCount} events · ${filingCount} filings`}
                </span>
              </button>
            );
          })}
        </div>
        {subfilters.length > 0 && (
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            {subfilters.map((subfilter) => {
              const count = filterFilingLedger(entries, subfilter.filter).length;
              return (
                <button
                  key={subfilter.filter}
                  type="button"
                  onClick={() => onFilterChange(subfilter.filter)}
                  className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition-colors ${
                    activeFilter === subfilter.filter
                      ? 'border-primary/80 bg-primary/10 text-primary'
                      : 'border-border bg-card text-muted-foreground hover:bg-muted/60 hover:text-foreground'
                  }`}
                >
                  {subfilter.label}
                  <span className="ml-1.5 font-mono opacity-75">{count}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
        {filteredEntries.map((entry) => (
          <li key={entry.trackingNumber} className="px-4 py-3">
            <div className="flex flex-wrap items-center gap-2">
              <a
                href={`${FILING_BASE}${encodeURIComponent(entry.trackingNumber)}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-mono text-xs font-medium text-primary underline underline-offset-2"
              >
                {entry.trackingNumber} <ExternalLink className="h-3 w-3" />
              </a>
              {entry.cited && (
                <Badge variant="secondary" className="text-[10px]">
                  Cited
                </Badge>
              )}
              {filingLedgerActivityChips(entry).map((chip) => (
                <Badge key={chip} variant="outline" className="text-[10px]">
                  {chip}
                </Badge>
              ))}
              {filingLedgerStatusChips(entry).map((chip) => (
                <Badge key={chip} variant="secondary" className="text-[10px]">
                  {chip}
                </Badge>
              ))}
            </div>
            <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
              {entrySubtitle(entry)}
            </p>
            <p className="mt-1.5 text-[13px] leading-6 text-muted-foreground">{entry.summary}</p>
          </li>
        ))}
      </ul>
      {referenceEntries.length > 0 && (
        <section className="mt-8">
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            References and benchmarks
          </h3>
          <p className="mb-3 text-xs text-muted-foreground">
            Visible supporting sources; excluded from event and competitive filing counts.
          </p>
          <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
            {referenceEntries.map((entry) => (
              <li key={`reference-${entry.trackingNumber}`} className="px-4 py-3">
                <p className="font-mono text-xs font-medium">{entry.trackingNumber}</p>
                <p className="mt-1 text-xs text-muted-foreground">{entry.summary}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

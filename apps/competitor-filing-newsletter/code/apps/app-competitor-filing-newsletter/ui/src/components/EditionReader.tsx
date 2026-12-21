import { Badge } from '@effectiveai/ui';
import { useState } from 'react';
import type { FilingLedgerFilter } from '../lib/citations';
import { parseEdition } from '../lib/edition';
import { isNonfilingEvent } from '../lib/evidenceLedger';
import { LANE_LABELS } from '../lib/lanes';
import { readMinutes } from '../lib/sections';
import { STATES_LABEL } from '../lib/tenantConfig';
import type { Edition, MarketRegime } from '../lib/types';
import { CitationsPanel } from './CitationsPanel';
import { EditionBody } from './EditionBody';
import { FeedbackBlock } from './FeedbackBlock';
import { LaneFilter, type LaneSelection } from './LaneFilter';
import { MarketEvidencePanel } from './MarketEvidencePanel';

function regimeLabel(regime: MarketRegime): string {
  if (regime === 'es') return 'Excess & surplus';
  return regime[0].toUpperCase() + regime.slice(1);
}

export function EditionReader({ edition }: { edition: Edition }) {
  const parsed = parseEdition(edition);
  const [tab, setTab] = useState<'article' | 'citations' | 'market'>('article');
  const [filingFilter, setFilingFilter] = useState<FilingLedgerFilter>('all');
  const [lane, setLane] = useState<LaneSelection>('all');
  const [regime, setRegime] = useState<'all' | MarketRegime>('all');
  // Only offer the Market evidence tab when the issue has something to show in it.
  const hasMarketEvidence = parsed.evidenceLedger.items.some(
    (item) =>
      isNonfilingEvent(item) ||
      item.evidence_role === 'benchmark' ||
      item.event_type === 'reference',
  );

  function filterForWeekCount(wc: string): FilingLedgerFilter | null {
    const label = wc.toLowerCase();
    if (label.includes('new filing')) return 'new-filings';
    if (label.includes('disposition')) return 'dispositions';
    if (label.includes('new objection')) return 'new-objections';
    if (label.includes('objection thread')) return 'resolved-objections';
    return null;
  }

  function openFilingFilter(wc: string, selectedLane: LaneSelection) {
    const filter = filterForWeekCount(wc);
    if (!filter) return;
    setLane(selectedLane);
    setRegime('all');
    setFilingFilter(filter);
    setTab('citations');
  }

  const countCategories = [
    { type: 'new filing', label: 'new filings' },
    { type: 'disposition', label: 'dispositions' },
    { type: 'new objection letter', label: 'new objection letters' },
    { type: 'resolved objection thread', label: 'resolved objection threads' },
  ] as const;

  const quietLane = (counts: Record<string, number>) =>
    Object.values(counts).every((count) => count === 0);

  return (
    <article className="mx-auto w-full max-w-[42rem] [font-variant-numeric:tabular-nums]">
      <header className="mb-8 text-center">
        <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-primary">
          Issue #{parsed.issueNumber}
        </p>
        <h1 className="font-serif text-3xl font-bold leading-tight tracking-tight sm:text-4xl">
          {parsed.windowLabel}
        </h1>
        <div className="mt-4 flex items-center justify-center gap-2 text-sm text-muted-foreground">
          <span>{parsed.editionDateLabel}</span>
          <span>·</span>
          <span>~{readMinutes(parsed.bodyMd)} min read</span>
          <span>·</span>
          <Badge
            variant={
              edition.status === 'sent'
                ? 'default'
                : edition.status === 'published'
                  ? 'secondary'
                  : 'outline'
            }
          >
            {edition.status}
          </Badge>
        </div>
        {parsed.roster && <p className="mt-3 text-xs text-muted-foreground">{parsed.roster}</p>}
      </header>

      {parsed.laneCounts.length > 0 && (
        <fieldset className="mb-10 space-y-4">
          <legend className="sr-only">Filing activity by lane</legend>
          {parsed.laneCounts.map(({ lane: countLane, counts }) => (
            <section
              key={countLane}
              aria-labelledby={`lane-counts-${countLane}`}
              className="overflow-hidden rounded-xl border border-border bg-card"
            >
              <h2
                id={`lane-counts-${countLane}`}
                className={`px-4 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground ${
                  quietLane(counts) ? 'py-3' : 'pt-3'
                }`}
              >
                {LANE_LABELS[countLane]}
                <span className="ml-2 font-normal normal-case tracking-normal">
                  · {STATES_LABEL}
                </span>
                {quietLane(counts) && (
                  <span className="mt-1 block font-normal normal-case tracking-normal">
                    No new filings or state actions this week.
                  </span>
                )}
              </h2>
              {!quietLane(counts) && (
                <div className="lane-count-grid mt-2 grid grid-cols-2 border-t border-border sm:grid-cols-4">
                  {countCategories.map(({ type, label }) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => openFilingFilter(`${counts[type]} ${label}`, countLane)}
                      className="min-w-0 px-2 py-4 text-center transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
                    >
                      <p className="font-serif text-2xl font-bold">{counts[type]}</p>
                      <p className="mt-0.5 text-[11px] leading-4 text-muted-foreground">{label}</p>
                    </button>
                  ))}
                </div>
              )}
            </section>
          ))}
        </fieldset>
      )}

      <div className="mb-8 flex justify-center">
        <div className="inline-flex rounded-lg border border-border bg-muted/40 p-0.5">
          <button
            type="button"
            onClick={() => setTab('article')}
            className={`rounded-md px-4 py-1.5 text-xs font-semibold transition-colors ${
              tab === 'article'
                ? 'bg-background text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            Article
          </button>
          <button
            type="button"
            onClick={() => {
              setFilingFilter('all');
              setTab('citations');
            }}
            className={`rounded-md px-4 py-1.5 text-xs font-semibold transition-colors ${
              tab === 'citations'
                ? 'bg-background text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            Filings
          </button>
          {hasMarketEvidence && (
            <button
              type="button"
              onClick={() => setTab('market')}
              className={`rounded-md px-4 py-1.5 text-xs font-semibold transition-colors ${
                tab === 'market'
                  ? 'bg-background text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Market evidence
            </button>
          )}
        </div>
      </div>

      {tab !== 'article' && (
        <div className="mb-6 space-y-3">
          <LaneFilter value={lane} onChange={setLane} available={parsed.lanes} />
          <fieldset className="flex justify-center gap-2">
            <legend className="sr-only">Market regime</legend>
            {(['all', 'admitted', 'es', 'unknown'] as const).map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={regime === value}
                onClick={() => setRegime(value)}
                className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                  regime === value
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border text-muted-foreground'
                }`}
              >
                {value === 'all' ? 'All regimes' : regimeLabel(value)}
              </button>
            ))}
          </fieldset>
        </div>
      )}

      {tab === 'article' ? (
        <>
          <EditionBody bodyMd={parsed.bodyMd} sourceMd={edition.content_md} />
          <FeedbackBlock />
        </>
      ) : tab === 'citations' ? (
        <CitationsPanel
          bodyMd={edition.content_md}
          activeFilter={filingFilter}
          onFilterChange={setFilingFilter}
          evidence={parsed.evidenceLedger.items}
          lane={lane}
          regime={regime}
        />
      ) : (
        <MarketEvidencePanel items={parsed.evidenceLedger.items} lane={lane} regime={regime} />
      )}
    </article>
  );
}

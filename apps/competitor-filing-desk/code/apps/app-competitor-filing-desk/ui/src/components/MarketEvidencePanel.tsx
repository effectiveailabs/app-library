import { Badge } from '@effectiveai/ui';
import { ExternalLink } from 'lucide-react';
import { useMemo } from 'react';
import { evidenceEvents, isNonfilingEvent } from '../lib/evidenceLedger';
import { LANE_LABELS } from '../lib/lanes';
import { TENANT_BASE_URL } from '../lib/tenantConfig';
import type { EvidenceItem, MarketRegime } from '../lib/types';
import type { LaneSelection } from './LaneFilter';

interface MarketEvidencePanelProps {
  items: EvidenceItem[];
  lane: LaneSelection;
  regime: 'all' | MarketRegime;
}

function artifactHref(item: EvidenceItem): string {
  const page = item.artifact_page ? `?page=${item.artifact_page}` : '';
  return `${TENANT_BASE_URL}/artifacts/${item.artifact_id}${page}`;
}

function regimeLabel(regime: MarketRegime): string {
  return regime === 'es' ? 'Excess & surplus' : regime[0].toUpperCase() + regime.slice(1);
}

export function MarketEvidencePanel({ items, lane, regime }: MarketEvidencePanelProps) {
  const events = useMemo(
    () =>
      evidenceEvents(items).filter((group) => {
        const event = group[0];
        return (
          isNonfilingEvent(event) &&
          (lane === 'all' || event.lane === lane) &&
          (regime === 'all' || event.market_regime === regime)
        );
      }),
    [items, lane, regime],
  );
  const marketEvents = events.filter((group) => group[0].evidence_role === 'market');
  const benchmarkGroups = new Map<string, EvidenceItem[]>();
  for (const item of items) {
    if (
      (item.evidence_role === 'benchmark' || item.event_type === 'reference') &&
      (lane === 'all' || item.lane === lane) &&
      (regime === 'all' || item.market_regime === regime)
    ) {
      const group = benchmarkGroups.get(item.event_id);
      if (group) group.push(item);
      else benchmarkGroups.set(item.event_id, [item]);
    }
  }
  const benchmarks = [...benchmarkGroups.values()];

  if (!marketEvents.length && !benchmarks.length) {
    return (
      <p className="py-8 text-center text-sm text-muted-foreground">
        No observed nonfiling market events match these filters.
      </p>
    );
  }

  return (
    <div>
      <p className="mb-6 text-center text-sm leading-6 text-muted-foreground">
        Observed non-SERFF events only. Coverage is evidence-driven and is not a complete market
        census. Benchmark events are labeled and excluded from competitive filing counts.
      </p>
      {[
        { label: 'Observed market events', groups: marketEvents },
        { label: 'References and benchmarks', groups: benchmarks },
      ].map(({ label, groups }) =>
        groups.length > 0 ? (
          <section key={label} className="mb-8">
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              {label}
            </h3>
            <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
              {groups.map((sources) => {
                const event = sources[0];
                return (
                  <li key={event.event_id} className="px-4 py-4">
                    <div className="flex flex-wrap items-center gap-2">
                      {event.event_type !== 'reference' && (
                        <Badge variant="outline">{event.event_type}</Badge>
                      )}
                      <Badge variant="secondary">{LANE_LABELS[event.lane]}</Badge>
                      <Badge variant="secondary">{regimeLabel(event.market_regime)}</Badge>
                      {event.evidence_role === 'benchmark' && (
                        <Badge variant="outline">Benchmark</Badge>
                      )}
                      <span className="ml-auto text-xs text-muted-foreground">
                        {event.event_date}
                      </span>
                    </div>
                    <p className="mt-3 text-sm leading-6">{event.summary}</p>
                    {(event.legal_writer || event.program) && (
                      <p className="mt-1 text-xs text-muted-foreground">
                        {[event.legal_writer, event.program].filter(Boolean).join(' · ')}
                      </p>
                    )}
                    <div className="mt-3 flex flex-wrap gap-3">
                      {sources.map((source) =>
                        source.source_kind === 'artifact' ? (
                          <a
                            key={source.id}
                            href={artifactHref(source)}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-xs text-primary underline underline-offset-2"
                          >
                            {source.source_label}
                            {source.artifact_page ? ` · p. ${source.artifact_page}` : ''}
                            <ExternalLink className="size-3" />
                          </a>
                        ) : (
                          <a
                            key={source.id}
                            href={`${TENANT_BASE_URL}/filing/${encodeURIComponent(source.filing_tracking_number ?? '')}`}
                            target="_blank"
                            rel="noreferrer"
                            className="text-xs text-primary underline underline-offset-2"
                          >
                            {source.source_label}
                          </a>
                        ),
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null,
      )}
    </div>
  );
}

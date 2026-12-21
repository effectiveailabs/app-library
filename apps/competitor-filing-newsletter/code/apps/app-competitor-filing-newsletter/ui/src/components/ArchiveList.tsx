import { Badge, Skeleton } from '@effectiveai/ui';
import { AlertTriangle } from 'lucide-react';
import { useState } from 'react';
import { excerpt, parseEdition } from '../lib/edition';
import { LANE_LABELS } from '../lib/lanes';
import { useEditions } from '../lib/queries';
import type { Lane } from '../lib/types';
import { LaneFilter, type LaneSelection } from './LaneFilter';

export function ArchiveList({ onOpen }: { onOpen: (editionId: number) => void }) {
  const { data: editions, isLoading } = useEditions();
  const [lane, setLane] = useState<LaneSelection>('all');

  if (isLoading) return <Skeleton className="h-64 w-full" />;
  if (!editions?.length)
    return <p className="py-12 text-center text-sm text-muted-foreground">No editions yet.</p>;

  const parsedEditions = editions.map((edition) => {
    try {
      return { edition, parsed: parseEdition(edition), error: null };
    } catch (error) {
      return {
        edition,
        parsed: null,
        error: error instanceof Error ? error.message : 'Unknown edition validation error.',
      };
    }
  });
  const visibleEditions = parsedEditions.filter(
    ({ parsed }) => !parsed || lane === 'all' || parsed.lanes.includes(lane as Lane),
  );

  return (
    <div className="mx-auto w-full max-w-2xl">
      <h1 className="mb-8 text-center font-serif text-3xl font-bold tracking-tight">Archive</h1>
      <div className="mb-4">
        <LaneFilter value={lane} onChange={setLane} />
      </div>
      {visibleEditions.length === 0 ? (
        <p className="py-12 text-center text-sm text-muted-foreground">
          No editions match this lane.
        </p>
      ) : (
        <div className="divide-y divide-border">
          {visibleEditions.map(({ edition: e, parsed, error }) => {
            if (!parsed) {
              return (
                <div key={e.id} className="py-6">
                  <div className="rounded-lg border border-[var(--alert-error-border)] bg-[var(--alert-error-bg)] p-4">
                    <div className="flex items-center gap-2 text-sm font-semibold text-[var(--alert-error-text)]">
                      <AlertTriangle className="size-4" />
                      Invalid draft · Issue #{e.issue_number}
                    </div>
                    <p className="mt-2 whitespace-pre-wrap text-xs leading-5 text-[var(--alert-error-text)]">
                      {error}
                    </p>
                  </div>
                </div>
              );
            }
            return (
              <button
                key={e.id}
                type="button"
                onClick={() => onOpen(e.id)}
                className="group block w-full py-6 text-left"
              >
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span className="font-semibold uppercase tracking-[0.15em] text-primary">
                    Issue #{e.issue_number}
                  </span>
                  <span>·</span>
                  <span>
                    {new Date(e.sent_at ?? e.created_at).toLocaleDateString(undefined, {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    })}
                  </span>
                  <Badge
                    variant={
                      e.status === 'sent'
                        ? 'default'
                        : e.status === 'published'
                          ? 'secondary'
                          : 'outline'
                    }
                    className="ml-auto"
                  >
                    {e.status}
                  </Badge>
                </div>
                <h2 className="mt-2 font-serif text-xl font-bold leading-snug tracking-tight group-hover:text-primary">
                  {parsed.dateline.replace(/^Issue #\d+ · /, '') || parsed.headline}
                </h2>
                <p className="mt-2 line-clamp-3 text-sm leading-6 text-muted-foreground">
                  {excerpt(e)}
                </p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {parsed.lanes.map((editionLane) => (
                    <Badge key={editionLane} variant="outline">
                      {LANE_LABELS[editionLane]}
                    </Badge>
                  ))}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

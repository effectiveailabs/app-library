import { Badge, Skeleton } from '@effectiveai/ui';
import {
  Activity,
  Building2,
  CalendarClock,
  ExternalLink,
  Map as MapIcon,
  Tags,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { useRuns, useTrackingConfig } from '../lib/queries';
import { DESK_ABOUT } from '../lib/tenantConfig';
import type { Run, TrackingConfig } from '../lib/types';

const categoryMeta: Record<TrackingConfig['category'], { title: string; icon: ReactNode }> = {
  carrier: { title: 'Tracked carriers', icon: <Building2 className="h-4 w-4" /> },
  topic: { title: 'Coverage topics', icon: <Tags className="h-4 w-4" /> },
  state: { title: 'States', icon: <MapIcon className="h-4 w-4" /> },
  cadence: { title: 'Cadence', icon: <CalendarClock className="h-4 w-4" /> },
};

const CATEGORY_ORDER: TrackingConfig['category'][] = ['carrier', 'topic', 'state', 'cadence'];

/**
 * Distilled from the desk's standing editorial spec
 * (`newsletter/editorial-comments.md` in the desk's context base package).
 * The producer agent reads the live spec every run; this is the
 * reader-facing summary of the rules the desk writes by.
 */
const kindLabel: Record<Run['kind'], string> = {
  weekly_loop: 'Weekly research',
  send: 'Send',
  reply_ingest: 'Reply ingest',
};

export function AboutPanel() {
  const { data: config, isLoading: configLoading } = useTrackingConfig();
  const { data: runs, isLoading: runsLoading } = useRuns();

  return (
    <div className="mx-auto w-full max-w-2xl space-y-10">
      <div className="text-center">
        <h1 className="font-serif text-3xl font-bold tracking-tight">
          About this intelligence brief
        </h1>
        <p className="mx-auto mt-3 max-w-lg text-sm leading-6 text-muted-foreground">
          {DESK_ABOUT}
        </p>
      </div>

      <section>
        <h2 className="mb-4 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground border-b border-border pb-2">
          What we track
        </h2>
        {configLoading ? (
          <Skeleton className="h-40 w-full" />
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {CATEGORY_ORDER.map((cat) => {
              const items = config?.filter((c) => c.category === cat) ?? [];
              if (!items.length) return null;
              const meta = categoryMeta[cat];
              return (
                <div key={cat} className="rounded-xl border border-border bg-card p-4">
                  <p className="flex items-center gap-2 text-sm font-semibold">
                    {meta.icon}
                    {meta.title}
                  </p>
                  <ul className="mt-3 space-y-2">
                    {items.map((c) => (
                      <li key={c.id} className="text-xs leading-5 text-muted-foreground">
                        {c.label ?? c.value}
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-4 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground border-b border-border pb-2">
          How it's made
        </h2>
        {runsLoading ? (
          <Skeleton className="h-32 w-full" />
        ) : (
          <div className="space-y-2">
            {runs?.map((r) => (
              <div
                key={r.id}
                className="flex flex-wrap items-center gap-2 rounded-lg border border-border px-3 py-2.5 text-sm"
              >
                <Activity className="h-3.5 w-3.5 text-muted-foreground" />
                <span className="font-medium">{kindLabel[r.kind]}</span>
                <Badge
                  variant={
                    r.status === 'succeeded'
                      ? 'default'
                      : r.status === 'failed'
                        ? 'destructive'
                        : 'secondary'
                  }
                >
                  {r.status}
                </Badge>
                <span className="text-xs text-muted-foreground">
                  {new Date(r.started_at).toLocaleDateString()}
                </span>
                <span className="text-xs text-muted-foreground">
                  {typeof r.stats.window === 'string' ? `window ${r.stats.window}` : ''}
                </span>
                {r.session_url && (
                  <a
                    href={r.session_url}
                    target="_blank"
                    rel="noreferrer"
                    className="ml-auto inline-flex items-center gap-1 text-xs text-primary underline underline-offset-2"
                  >
                    research session <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

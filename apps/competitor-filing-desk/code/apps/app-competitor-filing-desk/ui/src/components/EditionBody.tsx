import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@effectiveai/ui';
import { ArrowRight, ChevronDown } from 'lucide-react';
import { Fragment, useMemo } from 'react';
import { referenceFilings } from '../lib/citations';
import { leadHeadlines, slugify, splitSections } from '../lib/sections';
import { Markdown } from './Markdown';
import { PulseGrid } from './PulseGrid';
import { WatchlistCards } from './WatchlistCards';

function scrollToSection(slug: string) {
  document.getElementById(`sec-${slug}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

/** Scroll to the Nth lead story inside the lead-stories section. */
function scrollToLead(leadSlug: string, index: number) {
  const heading = document.getElementById(`sec-${leadSlug}`);
  const section = heading?.closest('section');
  const li = section?.querySelectorAll('ol > li')[index];
  (li ?? heading)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

/** Reader-facing section title overrides (legacy source headings). */
export function displayHeading(heading: string): string {
  // 2026-07-06 reframe: the watchlist is presented as the desk's open
  // questions — what we're waiting to answer and what settles each one.
  if (/^watchlist/i.test(heading)) return 'Open questions';
  if (/^lead stories/i.test(heading)) return 'Filing highlights';
  return heading;
}

/** Compact display name for the contents strip. */
function shortName(heading: string): string {
  if (/^also this week/i.test(heading)) return 'Briefs';
  if (/^data gaps/i.test(heading)) return 'Data gaps';
  if (/^regulatory friction/i.test(heading)) return 'Friction';
  if (/^big-state pulse/i.test(heading)) return 'State pulse';
  if (/^watchlist/i.test(heading)) return 'Open questions';
  if (/^lead stories/i.test(heading)) return 'Filing highlights';
  if (/^market research/i.test(heading)) return 'Market research';
  if (/^lane activity/i.test(heading)) return 'Lane activity';
  if (/^coverage details/i.test(heading)) return 'Coverage details';
  return heading;
}

/** Item count per section — bullets/numbered items, or states for the pulse. */
function itemCount(heading: string, content: string): number {
  if (/big-state pulse/i.test(heading)) {
    return [...content.matchAll(/\*\*[A-Z]{2}\b/g)].length;
  }
  return content.split('\n').filter((l) => /^(?:[-*]|\d+\.)\s/.test(l.trim())).length;
}

export function EditionBody({ bodyMd, sourceMd = bodyMd }: { bodyMd: string; sourceMd?: string }) {
  const sections = useMemo(() => splitSections(bodyMd), [bodyMd]);
  const leads = useMemo(() => leadHeadlines(bodyMd), [bodyMd]);
  // Reference-only citations (marked in the cited-filings appendix) stay
  // plain text in the article — linking them would land on "Filing not found".
  const unlinked = useMemo(() => referenceFilings(sourceMd), [sourceMd]);
  const headed = sections.filter((s): s is { heading: string; content: string } =>
    Boolean(s.heading),
  );
  const leadSlug = slugify(headed.find((s) => /lead stor/i.test(s.heading))?.heading ?? '');

  return (
    <div>
      {leads.length > 0 && (
        <div className="mb-10 rounded-xl border border-border bg-card px-5 py-4">
          <p className="mb-1 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            This week in 30 seconds
          </p>
          <ol className="divide-y divide-border/60">
            {leads.map((headline, i) => (
              <li key={headline}>
                <button
                  type="button"
                  className="group flex w-full items-baseline gap-3 py-2.5 text-left"
                  onClick={() => scrollToLead(leadSlug, i)}
                >
                  <span className="shrink-0 font-mono text-[11px] font-bold text-primary/60">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <span className="flex-1 text-[13.5px] leading-6 transition-colors group-hover:text-primary">
                    {headline}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 self-center text-primary opacity-0 transition-opacity group-hover:opacity-100" />
                </button>
              </li>
            ))}
          </ol>
          {headed.length > 1 && (
            <div className="mt-2 flex flex-wrap items-center gap-y-1 border-t border-border pt-3 text-[11px] text-muted-foreground">
              <span className="mr-2 font-semibold uppercase tracking-[0.08em]">Contents</span>
              {headed.map((s, i) => {
                const n = itemCount(s.heading, s.content);
                return (
                  <Fragment key={s.heading}>
                    {i > 0 && <span className="mx-2 opacity-40">·</span>}
                    <button
                      type="button"
                      onClick={() => scrollToSection(slugify(s.heading))}
                      className="transition-colors hover:text-primary"
                    >
                      {shortName(s.heading)}
                      {n > 0 && (
                        <span className="ml-1.5 font-mono text-[10px] opacity-60">{n}</span>
                      )}
                    </button>
                  </Fragment>
                );
              })}
            </div>
          )}
        </div>
      )}

      {sections.map((s, i) =>
        s.heading === null ? (
          // biome-ignore lint/suspicious/noArrayIndexKey: static section order
          <Markdown key={i} content={s.content} unlinkedFilings={unlinked} />
        ) : /^(?:data gaps|coverage details)/i.test(s.heading) ? (
          <section key={s.heading}>
            <Collapsible>
              <CollapsibleTrigger
                id={`sec-${slugify(s.heading)}`}
                className="group mt-10 mb-4 flex w-full scroll-mt-4 items-center justify-between border-b border-border pb-2 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground transition-colors hover:text-foreground"
              >
                <span>{displayHeading(s.heading)}</span>
                <span className="flex items-center gap-1 text-[10px] font-medium normal-case tracking-normal opacity-70">
                  {/^coverage details/i.test(s.heading)
                    ? 'scope and limitations'
                    : 'standing boilerplate'}
                  <ChevronDown className="h-3.5 w-3.5 transition-transform group-data-[state=open]:rotate-180" />
                </span>
              </CollapsibleTrigger>
              <CollapsibleContent>
                <Markdown content={s.content} unlinkedFilings={unlinked} />
              </CollapsibleContent>
            </Collapsible>
          </section>
        ) : (
          <section key={s.heading}>
            <h3
              id={`sec-${slugify(s.heading)}`}
              className="mt-10 mb-4 scroll-mt-4 border-b border-border pb-2 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground"
            >
              {displayHeading(s.heading)}
            </h3>
            {/big-state pulse/i.test(s.heading) ? (
              <PulseGrid content={s.content} unlinkedFilings={unlinked} />
            ) : /watchlist/i.test(s.heading) ? (
              <WatchlistCards content={s.content} unlinkedFilings={unlinked} />
            ) : (
              <Markdown content={s.content} unlinkedFilings={unlinked} />
            )}
          </section>
        ),
      )}
    </div>
  );
}

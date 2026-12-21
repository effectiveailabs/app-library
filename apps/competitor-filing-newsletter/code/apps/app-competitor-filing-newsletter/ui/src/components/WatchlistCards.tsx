import { Markdown } from './Markdown';

// 2026-07-06 reframe: the section reads as the desk's OPEN QUESTIONS —
// each card is something we're waiting to answer, with the evidence that
// settles it. Accepts both the legacy source markers (*What we want:*)
// and the current ones (*What settles it:*), so old issues render
// identically under the new frame.

interface WatchItem {
  titleMd: string;
  bodyMd: string;
  settlesMd: string | null;
  thread: string | null;
  closed: boolean;
}

function parseItems(md: string): WatchItem[] {
  const items: WatchItem[] = [];
  for (const raw of md.split(/\n(?=-\s)/)) {
    const item = raw.trim().replace(/^-\s+/, '');
    if (!item) continue;

    let rest = item;
    let thread: string | null = null;
    const threadMatch = rest.match(/\*\*Thread:\s*([^*]+?)\.?\*\*\.?\s*/);
    if (threadMatch) {
      thread = threadMatch[1].trim();
      rest = rest.replace(threadMatch[0], '').trim();
    }

    let settlesMd: string | null = null;
    const settlesMatch = rest.match(/\*What (?:settles it|we want):\*\s*([\s\S]+)$/);
    if (settlesMatch) {
      settlesMd = settlesMatch[1].trim();
      rest = rest.slice(0, settlesMatch.index).trim();
    }

    let titleMd = rest;
    let bodyMd = '';
    const titleMatch = rest.match(/^\*\*([\s\S]+?)\*\*\s*/);
    if (titleMatch) {
      // Drop the orphaned trailing period — status words absorb the sentence end.
      titleMd = `**${titleMatch[1].replace(/\.\s*$/, '')}**`;
      bodyMd = rest.slice(titleMatch[0].length).trim();
    }

    items.push({
      titleMd,
      bodyMd,
      settlesMd,
      thread,
      closed: /\bDROPPED\b/.test(titleMd),
    });
  }
  return items;
}

export function WatchlistCards({
  content,
  unlinkedFilings,
}: {
  content: string;
  unlinkedFilings?: ReadonlySet<string>;
}) {
  const items = parseItems(content);
  if (!items.length) return <Markdown content={content} unlinkedFilings={unlinkedFilings} />;

  return (
    <div className="space-y-3">
      <p className="text-xs leading-5 text-muted-foreground">
        Questions the desk is waiting to answer, and the evidence that settles each one. Every
        question resolves or closes within three issues — the answer runs in the issue that closes
        it.
      </p>
      {items.map((item) => (
        <div
          key={item.titleMd}
          className={`rounded-xl border border-border p-4 ${
            item.closed ? 'bg-muted/30 opacity-70' : 'bg-card'
          }`}
        >
          <div className="text-[14px] font-medium leading-6 [&_p]:mb-0 [&_p]:text-[14px]">
            <Markdown content={item.titleMd} unlinkedFilings={unlinkedFilings} />
          </div>
          {item.bodyMd && (
            <div className="mt-1.5 text-[13px] leading-6 text-muted-foreground [&_p]:mb-0 [&_p]:text-[13px]">
              <Markdown content={item.bodyMd} unlinkedFilings={unlinkedFilings} />
            </div>
          )}
          {item.settlesMd && (
            <div className="mt-2.5 rounded-lg bg-muted/50 px-3 py-2">
              <div className="text-[13px] leading-6 [&_p]:mb-0 [&_p]:text-[13px]">
                <span className="mr-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  What settles it
                </span>
                <Markdown content={item.settlesMd} unlinkedFilings={unlinkedFilings} />
              </div>
            </div>
          )}
          {item.thread && (
            <div className="mt-2.5">
              <span className="inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
                {item.thread}
              </span>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

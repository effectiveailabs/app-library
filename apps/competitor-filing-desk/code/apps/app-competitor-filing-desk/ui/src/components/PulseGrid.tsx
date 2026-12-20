import { Markdown } from './Markdown';

interface PulseEntry {
  state: string | null;
  note: string | null;
  content: string;
  quiet: boolean;
}

const STATE_START_RE = /\*\*([A-Z]{2})\b/g;

/** The QUIET badge already says it — drop the redundant leading "quiet"
 * from the prose. A bare "quiet." entry gets a readable fallback line. */
function stripQuietPrefix(content: string): string {
  const stripped = content.replace(/^quiet\s*(?:[.—–:-]+\s*)?/i, '').trim();
  if (!stripped) return 'No roster filings this window.';
  return /[a-z]/.test(stripped.charAt(0))
    ? stripped.charAt(0).toUpperCase() + stripped.slice(1)
    : stripped;
}

function parseSegment(segment: string): PulseEntry | null {
  const m = segment.match(/^\*\*([A-Z]{2})\b([^*]*)\*\*:?\s*([\s\S]*)$/);
  if (!m) return null;
  const [, state, boldExtra, rest] = m;
  let note: string | null = null;
  let content = rest.trim();
  const extra = boldExtra.trim();
  if (extra.startsWith('(')) {
    note = extra.replace(/^[(\s]+|[):\s]+$/g, '');
  } else if (extra.startsWith(':')) {
    const msg = extra.slice(1).trim();
    if (msg) content = `**${msg}**${content ? ` ${content}` : ''}`;
  }
  const plainStart = content
    .replace(/[*_`[\]]/g, '')
    .slice(0, 40)
    .toLowerCase();
  const quiet = plainStart.includes('quiet');
  if (quiet) content = stripQuietPrefix(content);
  return { state, note, content, quiet };
}

function parsePulse(md: string): PulseEntry[] {
  const entries: PulseEntry[] = [];
  for (const line of md.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const starts = [...trimmed.matchAll(STATE_START_RE)].map((m) => m.index ?? 0);
    if (!starts.length || starts[0] !== 0) {
      entries.push({ state: null, note: null, content: trimmed, quiet: false });
      continue;
    }
    for (let i = 0; i < starts.length; i++) {
      const seg = trimmed.slice(starts[i], starts[i + 1]).trim();
      const parsed = parseSegment(seg);
      if (parsed) entries.push(parsed);
      else entries.push({ state: null, note: null, content: seg, quiet: false });
    }
  }
  return entries;
}

export function PulseGrid({
  content,
  unlinkedFilings,
}: {
  content: string;
  unlinkedFilings?: ReadonlySet<string>;
}) {
  const entries = parsePulse(content);
  if (!entries.some((e) => e.state))
    return <Markdown content={content} unlinkedFilings={unlinkedFilings} />;

  return (
    <div className="space-y-3">
      {entries.map((e) =>
        e.state ? (
          <div
            key={`${e.state}-${e.content.slice(0, 24)}`}
            className={`flex gap-3 rounded-xl border border-border p-3.5 ${
              e.quiet ? 'bg-muted/30 opacity-75' : 'bg-card'
            }`}
          >
            <div className="flex flex-col items-center gap-1">
              <span
                className={`flex h-9 w-11 shrink-0 items-center justify-center rounded-lg font-mono text-sm font-bold ${
                  e.quiet ? 'bg-muted text-muted-foreground' : 'bg-primary/10 text-primary'
                }`}
              >
                {e.state}
              </span>
              {e.quiet && (
                <span className="text-[9px] uppercase tracking-wide text-muted-foreground">
                  quiet
                </span>
              )}
            </div>
            <div className="min-w-0 text-[14px] leading-6 [&_p]:mb-0 [&_p]:text-[14px]">
              {e.note && <p className="mb-1 text-[11px] text-muted-foreground">{e.note}</p>}
              <Markdown content={e.content} unlinkedFilings={unlinkedFilings} />
            </div>
          </div>
        ) : (
          <div key={`plain-${e.content.slice(0, 32)}`} className="[&_p]:mb-2">
            <Markdown content={e.content} unlinkedFilings={unlinkedFilings} />
          </div>
        ),
      )}
    </div>
  );
}

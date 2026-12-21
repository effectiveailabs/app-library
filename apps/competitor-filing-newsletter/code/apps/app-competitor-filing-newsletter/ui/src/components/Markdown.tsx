import { Fragment, type ReactNode } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { expandSlashSuffixes, TRACKING_RE_SRC } from '../lib/citations';
import { DATA_SOURCE_EXACT_RE, dataSourceLabel } from '../lib/dataSources';
import { readerProse } from '../lib/readerProse';
import { TENANT_BASE_URL } from '../lib/tenantConfig';

const stripFrontmatter = (md: string) => md.replace(/^---\n[\s\S]*?\n---\n/, '');

export const FILING_BASE = `${TENANT_BASE_URL}/filing/`;
export const ARTIFACT_BASE = `${TENANT_BASE_URL}/artifacts/`;
const FILING_ID_RE = new RegExp(`\\b(?:${TRACKING_RE_SRC})\\b`, 'g');
const SLASH_RUN_RE = /^(?:\/\d{3,11})+/;
const ARTIFACT_LINK_RE =
  /\]\((?:artifact:\/\/|\/artifacts\/)([0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})(?:(?:\?page=|#page=)(\d+))?\)/gi;

function filingLink(tn: string, label: string = tn): string {
  return `[${label}](${FILING_BASE}${encodeURIComponent(tn)})`;
}

function normalizeArtifactLinks(md: string): string {
  return md.replace(ARTIFACT_LINK_RE, (_match, artifactId: string, page: string | undefined) => {
    const pageQuery = page ? `?page=${page}` : '';
    return `](${ARTIFACT_BASE}${artifactId}${pageQuery})`;
  });
}

/**
 * Auto-link SERFF tracking numbers to the filing page — including slash
 * shorthand (`WDRX-135001097/1876/1976/1970` links all four filings).
 * `unlinked` filings (reference-only citations, e.g. a credit model the
 * memo points to) stay plain text — no dead "Filing not found" links.
 */
function linkifyFilings(md: string, unlinked?: ReadonlySet<string>): string {
  const excluded: Array<[number, number]> = [];
  for (const re of [/`[^`\n]+`/g, /\[[^\]]*\]\([^)]*\)/g, /```[\s\S]*?```/g]) {
    for (const m of md.matchAll(re)) {
      excluded.push([m.index, m.index + m[0].length]);
    }
  }
  let out = '';
  let cursor = 0;
  for (const m of md.matchAll(FILING_ID_RE)) {
    const i = m.index;
    if (i < cursor) continue; // consumed as part of a previous slash run
    if (excluded.some(([s, e]) => i >= s && i < e)) continue;
    out += md.slice(cursor, i);
    cursor = i + m[0].length;
    out += unlinked?.has(m[0]) ? m[0] : filingLink(m[0]);
    // Slash shorthand: link each suffix to its expanded tracking number.
    const run = md.slice(cursor).match(SLASH_RUN_RE);
    if (run) {
      const suffixes = run[0].split('/').filter(Boolean);
      const expanded = expandSlashSuffixes(m[0], run[0]);
      for (let k = 0; k < suffixes.length; k++) {
        const full = expanded[k];
        out += `/${full && !unlinked?.has(full) ? filingLink(full, suffixes[k]) : suffixes[k]}`;
      }
      cursor += run[0].length;
    }
  }
  return out + md.slice(cursor);
}

// ── Inline token enrichment: status pills + rate-delta chips ─────────

// Toned down 2026-07-06 (demo feedback): semantic color lives in the FONT
// only — no background highlights in the narrative surface.
const PILL_BASE = 'mx-0.5 font-mono text-[10px] font-bold tracking-wide';

const STATUS_STYLES: Record<string, string> = {
  NEW: 'text-sky-700 dark:text-sky-300',
  MOVED: 'text-violet-700 dark:text-violet-300',
  'STILL PENDING': 'text-amber-700 dark:text-amber-300',
  PENDING: 'text-amber-700 dark:text-amber-300',
  RESOLVED: 'text-emerald-700 dark:text-emerald-300',
  APPROVED: 'text-emerald-700 dark:text-emerald-300',
  FILED: 'text-teal-700 dark:text-teal-300',
  WITHDRAWN: 'text-rose-700 dark:text-rose-300',
  RETURNED: 'text-rose-700 dark:text-rose-300',
  DROPPED: 'text-muted-foreground',
  KNOWN: 'text-muted-foreground',
  'KNOWN-posture': 'text-muted-foreground',
  Hygiene: 'text-muted-foreground',
};

const TOKEN_RE =
  /\[(NEW|MOVED|STILL PENDING|RESOLVED|DROPPED|KNOWN-posture|KNOWN|Hygiene)\]|\b(STILL PENDING|NEW|MOVED|RESOLVED|DROPPED|APPROVED|WITHDRAWN|RETURNED|FILED|PENDING)\b|([+\-−]\d+(?:\.\d+)?%)|(?<![\w.%])(0(?:\.0+)?%)/g;

function deltaStyle(token: string): string {
  if (token.startsWith('+')) return 'text-orange-700 dark:text-orange-300';
  if (token.startsWith('-') || token.startsWith('−')) return 'text-sky-700 dark:text-sky-300';
  return 'text-muted-foreground';
}

/** Editorial framing labels (*Act:*, *Watch:*, …) → small-caps label style. */
const FRAME_LABELS: [RegExp, string][] = [
  [/^act:$/i, 'text-emerald-700 dark:text-emerald-300'],
  [/^watch:$/i, 'text-amber-700 dark:text-amber-300'],
  [/^don['’]?t overread[^:]*:$/i, 'text-rose-700 dark:text-rose-400'],
  [/^what we want:$/i, 'text-primary'],
  [/^stream:$/i, 'text-muted-foreground'],
];

function richText(text: string): ReactNode {
  const parts: ReactNode[] = [];
  let cursor = 0;
  let key = 0;
  for (const m of text.matchAll(TOKEN_RE)) {
    const i = m.index ?? 0;
    if (i > cursor) parts.push(text.slice(cursor, i));
    const status = m[1] ?? m[2];
    if (status !== undefined) {
      parts.push(
        <span
          key={key++}
          className={`${PILL_BASE} ${STATUS_STYLES[status] ?? 'text-muted-foreground'}`}
        >
          {status}
        </span>,
      );
    } else {
      const delta = m[3] ?? m[4];
      parts.push(
        <span key={key++} className={`${PILL_BASE} tabular-nums ${deltaStyle(delta)}`}>
          {delta}
        </span>,
      );
    }
    cursor = i + m[0].length;
  }
  if (!parts.length) return text;
  if (cursor < text.length) parts.push(text.slice(cursor));
  return parts;
}

function rich(children: ReactNode): ReactNode {
  if (typeof children === 'string') return richText(children);
  if (Array.isArray(children)) {
    return children.map((c, i) => (
      // biome-ignore lint/suspicious/noArrayIndexKey: static inline markdown children, order never changes
      <Fragment key={i}>{typeof c === 'string' ? richText(c) : c}</Fragment>
    ));
  }
  return children;
}

export function Markdown({
  content,
  unlinkedFilings,
}: {
  content: string;
  /** Tracking numbers to leave as plain text (reference-only citations
   * that would 404 on the filing page). See referenceFilings(). */
  unlinkedFilings?: ReadonlySet<string>;
}) {
  return (
    <ReactMarkdown
      // singleTilde:false — the desk writes "~3.8 months" / "~-11.2%" as
      // approximation notation; GFM's single-tilde strikethrough was
      // pairing them and striking whole paragraphs (Issue #0, lead 5).
      remarkPlugins={[[remarkGfm, { singleTilde: false }]]}
      components={{
        h1: ({ children }) => (
          <h1 className="font-serif text-2xl font-bold mt-10 mb-4 tracking-tight">{children}</h1>
        ),
        h2: ({ children }) => (
          <h2 className="font-serif text-xl font-bold mt-10 mb-3 tracking-tight">{children}</h2>
        ),
        h3: ({ children }) => (
          <h3 className="mt-10 mb-4 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground border-b border-border pb-2">
            {children}
          </h3>
        ),
        p: ({ children }) => (
          <p className="mb-4 text-[15px] leading-7 [overflow-wrap:anywhere]">{rich(children)}</p>
        ),
        ul: ({ children }) => (
          <ul className="list-disc pl-5 space-y-2 mb-4 text-[15px] leading-7">{children}</ul>
        ),
        // react-markdown v9 no longer passes `ordered`/`index` to `li`,
        // so story numbering lives entirely on the `ol` via CSS counters
        // and descendant selectors — robust to library prop changes.
        ol: ({ children }) => (
          <ol className="mb-4 space-y-5 [counter-reset:story] [&>li]:relative [&>li]:scroll-mt-6 [&>li]:pl-10 [&>li]:text-[15px] [&>li]:leading-7 [&>li]:[counter-increment:story] [&>li]:before:absolute [&>li]:before:left-0 [&>li]:before:top-0.5 [&>li]:before:flex [&>li]:before:h-6 [&>li]:before:w-6 [&>li]:before:items-center [&>li]:before:justify-center [&>li]:before:rounded-full [&>li]:before:bg-primary/10 [&>li]:before:font-serif [&>li]:before:text-sm [&>li]:before:font-bold [&>li]:before:text-primary [&>li]:before:content-[counter(story)]">
            {children}
          </ol>
        ),
        li: ({ children }) => <li>{rich(children)}</li>,
        strong: ({ children }) => <strong className="font-semibold">{rich(children)}</strong>,
        em: ({ children }) => {
          // The desk's framing vocabulary (*Act:*, *Watch:*, *Don't
          // overread:*) renders as Axios-style editorial labels.
          const text =
            typeof children === 'string'
              ? children
              : Array.isArray(children) && children.length === 1 && typeof children[0] === 'string'
                ? children[0]
                : null;
          if (text) {
            const label = text.trim();
            const style = FRAME_LABELS.find(([re]) => re.test(label));
            if (style) {
              return (
                <span
                  className={`mr-0.5 font-sans text-[10px] font-bold uppercase tracking-[0.08em] ${style[1]}`}
                >
                  {label.replace(/:$/, '')}:
                </span>
              );
            }
          }
          return <em className="italic text-muted-foreground">{rich(children)}</em>;
        },
        code: ({ children }) => {
          // Safety net: readerProse() strips data-source cites before
          // parsing, so this branch only fires if one slips through — it
          // renders as plain prose (no chip), original id in the tooltip.
          const text = typeof children === 'string' ? children.trim() : null;
          if (text && DATA_SOURCE_EXACT_RE.test(text)) {
            return <span title={text}>{dataSourceLabel(text)}</span>;
          }
          return (
            <code className="rounded bg-muted px-1 py-0.5 font-mono text-[12px]">{children}</code>
          );
        },
        table: ({ children }) => (
          <div className="overflow-x-auto mb-4 rounded-lg border border-border">
            <table className="w-full text-sm border-collapse">{children}</table>
          </div>
        ),
        th: ({ children }) => (
          <th className="border-b border-border bg-muted/60 px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide">
            {children}
          </th>
        ),
        td: ({ children }) => (
          <td className="border-b border-border/60 px-3 py-2 align-top text-[13px] leading-6 tabular-nums">
            {rich(children)}
          </td>
        ),
        hr: () => (
          <div className="my-8 flex items-center justify-center gap-2 text-muted-foreground">
            <span className="text-xs tracking-[0.5em]">· · ·</span>
          </div>
        ),
        a: ({ children, href }) =>
          href?.startsWith(FILING_BASE) || href?.startsWith(ARTIFACT_BASE) ? (
            <a
              href={href}
              target="_blank"
              rel="noreferrer"
              className="mx-0.5 inline-flex items-center rounded bg-muted px-1.5 py-0 align-[1px] font-mono text-[11px] font-medium text-muted-foreground no-underline transition-colors hover:bg-primary/10 hover:text-primary"
            >
              {children}
            </a>
          ) : (
            <a
              href={href}
              target="_blank"
              rel="noreferrer"
              className="text-primary underline underline-offset-2 decoration-primary/40 hover:decoration-primary"
            >
              {children}
            </a>
          ),
        blockquote: ({ children }) => (
          <blockquote className="mb-4 rounded-r-lg border-l-2 border-amber-500/60 bg-amber-500/5 py-2 pl-4 pr-3 text-[14px] leading-6 [&_p]:mb-0">
            {children}
          </blockquote>
        ),
      }}
    >
      {linkifyFilings(
        normalizeArtifactLinks(readerProse(stripFrontmatter(content))),
        unlinkedFilings,
      )}
    </ReactMarkdown>
  );
}

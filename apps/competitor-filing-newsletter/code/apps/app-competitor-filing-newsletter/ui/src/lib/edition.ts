import { humanizeDataSources } from './dataSources';
import { isFilingEventType, parseEvidenceLedger } from './evidenceLedger';
import { parseEditionLanes } from './lanes';
import { stripMachineSections } from './sections';
import type { Edition, EvidenceItem, EvidenceLedger, FilingEventType, Lane } from './types';

export interface LaneFilingCounts {
  lane: Lane;
  counts: Record<FilingEventType, number>;
}

export interface ParsedEdition {
  issueNumber: number;
  headline: string;
  dateline: string;
  windowLabel: string;
  editionDateLabel: string;
  roster: string | null;
  weekCounts: string[];
  weekCountsNote: string | null;
  laneCounts: LaneFilingCounts[];
  bodyMd: string;
  lanes: Lane[];
  evidenceLedger: EvidenceLedger;
  edition: Edition;
}

const FRONTMATTER_RE = /^---\n[\s\S]*?\n---\n/;
const YOU_ASKED_SECTION_RE = /^### You asked[^\n]*\n[\s\S]*?(?=^### |^---\s*$)/m;
// Trailing housekeeping closer: hr + italic process note (loop-memory /
// tracking-spec plumbing) — internal, not reader content. Keyed on the
// internal terms so it survives wording changes across editions.
const TRAILING_CLOSER_RE =
  /\n-{3,}\s*\n+\s*\*[^*\n]*(?:loop memory|tracking[ -]spec)[^*\n]*\*\s*$/i;

function frontmatterValue(markdown: string, key: string): string | null {
  const block = markdown.match(/^---\n([\s\S]*?)\n---(?:\n|$)/)?.[1];
  if (!block) return null;
  const value = block.match(new RegExp(`^${key}:\\s*(.+?)\\s*$`, 'm'))?.[1];
  return value?.replace(/^["']|["']$/g, '') ?? null;
}

function parseIsoDate(value: string | null): Date | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value ? null : date;
}

function formatLongDate(date: Date): string {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

export function formatEditionWindow(startValue: string | null, endValue: string | null): string {
  const start = parseIsoDate(startValue);
  const end = parseIsoDate(endValue);
  if (!start || !end) return '';
  const startMonth = start.toLocaleString('en-US', { timeZone: 'UTC', month: 'long' });
  const endMonth = end.toLocaleString('en-US', { timeZone: 'UTC', month: 'long' });
  const startDay = start.getUTCDate();
  const endDay = end.getUTCDate();
  const startYear = start.getUTCFullYear();
  const endYear = end.getUTCFullYear();
  if (startYear === endYear && startMonth === endMonth) {
    return `${startMonth} ${startDay}–${endDay}, ${endYear}`;
  }
  if (startYear === endYear) {
    return `${startMonth} ${startDay}–${endMonth} ${endDay}, ${endYear}`;
  }
  return `${startMonth} ${startDay}, ${startYear}–${endMonth} ${endDay}, ${endYear}`;
}

function headingWindow(...headings: Array<string | undefined>): string {
  for (const heading of headings) {
    if (!heading) continue;
    const cleaned = heading
      .replace(/^Issue #\d+\s*·\s*/i, '')
      .replace(/^Week of\s+/i, '')
      .trim();
    if (/[A-Za-z]+ \d{1,2}\s*[–-]\s*(?:[A-Za-z]+ )?\d{1,2},\s*\d{4}/.test(cleaned)) {
      return cleaned;
    }
  }
  return '';
}

export function filingCountsByLane(items: EvidenceItem[], lanes: Lane[]): LaneFilingCounts[] {
  const events = new Map<string, EvidenceItem[]>();
  for (const item of items) {
    const group = events.get(item.event_id);
    if (group) group.push(item);
    else events.set(item.event_id, [item]);
  }
  return lanes.map((lane) => {
    const counts: Record<FilingEventType, number> = {
      'new filing': 0,
      disposition: 0,
      'new objection letter': 0,
      'resolved objection thread': 0,
    };
    for (const group of events.values()) {
      const event = group[0];
      if (
        event.lane !== lane ||
        event.evidence_role !== 'market' ||
        !isFilingEventType(event.event_type) ||
        !group.some((source) => source.source_kind === 'filing')
      )
        continue;
      counts[event.event_type] += 1;
    }
    return { lane, counts };
  });
}

export function parseEdition(e: Edition): ParsedEdition {
  const lanes = parseEditionLanes(e.content_md);
  const evidenceLedger = parseEvidenceLedger(e.content_md, lanes);
  let md = e.content_md.replace(FRONTMATTER_RE, '').trim();
  md = md.replace(YOU_ASKED_SECTION_RE, '');
  md = md.replace(TRAILING_CLOSER_RE, '');

  let headline = `Issue #${e.issue_number}`;
  let dateline = '';
  const h1 = md.match(/^# (.+)$/m);
  if (h1) {
    headline = h1[1];
    md = md.replace(h1[0], '');
  }
  const h2 = md.match(/^## (.+)$/m);
  if (h2) {
    dateline = h2[1];
    md = md.replace(h2[0], '');
  }

  const windowLabel =
    formatEditionWindow(
      frontmatterValue(e.content_md, 'window_start'),
      frontmatterValue(e.content_md, 'window_end'),
    ) ||
    headingWindow(h1?.[1], h2?.[1]) ||
    dateline.replace(/^Issue #\d+\s*·\s*(?:Week of\s*)?/i, '') ||
    headline;
  const frontmatterDate = parseIsoDate(frontmatterValue(e.content_md, 'date'));
  const headingDate =
    h2?.[1] && /^[A-Za-z]+ \d{1,2},\s*\d{4}$/.test(h2[1].trim()) ? h2[1].trim() : '';
  const editionDateLabel =
    (frontmatterDate ? formatLongDate(frontmatterDate) : headingDate) ||
    'Edition date not provided';

  let roster: string | null = null;
  const rosterMatch = md.match(/^\*\*Roster:\*\* (.+)$/m);
  if (rosterMatch) {
    roster = rosterMatch[1];
    md = md.replace(rosterMatch[0], '');
  }

  let weekCounts: string[] = [];
  let weekCountsNote: string | null = null;
  const wcMatch = md.match(/^\*\*Week counts:\*\* (.+)$/m);
  if (wcMatch) {
    const noteMatch = wcMatch[1].match(/\(([^)]*)\)\s*$/);
    if (noteMatch) {
      // "counts from <tables>" is verification plumbing — drop the clause
      // entirely (2026-07-06 rev. 2), keep the reader-relevant caveats.
      const note = noteMatch[1]
        .replace(/`/g, '')
        .replace(/;\s*counts from[^—;)]*—\s*/, '; ')
        .replace(/;?\s*counts from[^;—)]*$/, '');
      weekCountsNote = humanizeDataSources(note);
    }
    weekCounts = wcMatch[1]
      .replace(/\s*\(.*\)\s*$/, '')
      .split('·')
      .map((s) => s.trim())
      .filter(Boolean);
    md = md.replace(wcMatch[0], '');

    const dispositionNoteMatch = md.match(/^Dispositions:\s+(.+)$/m);
    if (dispositionNoteMatch) {
      weekCountsNote = `Dispositions: ${dispositionNoteMatch[1].trim()}`;
      md = md.replace(dispositionNoteMatch[0], '');
    }
  }
  md = md.replace(/^Overlap: \d+ filings submitted and disposed in this window\.\s*$/m, '');

  return {
    issueNumber: e.issue_number,
    headline,
    dateline,
    windowLabel,
    editionDateLabel,
    roster,
    weekCounts,
    weekCountsNote,
    laneCounts: filingCountsByLane(evidenceLedger.items, lanes),
    bodyMd: stripMachineSections(md)
      .replace(/^\s*---\s*$/m, '')
      .trim(),
    lanes,
    evidenceLedger,
    edition: e,
  };
}

export function excerpt(e: Edition, maxLen = 220): string {
  const { bodyMd } = parseEdition(e);
  const firstStory = bodyMd.split('\n').find((l) => /^1\. /.test(l.trim()));
  const text = (firstStory ?? bodyMd)
    .replace(/[*_`#[\]]/g, '')
    .replace(/\(.*?\)/g, '')
    .trim();
  return text.length > maxLen ? `${text.slice(0, maxLen)}…` : text;
}

/** Split edition body markdown into ###-headed sections for rich rendering. */

/** Hide machine appendices before prose/citation scanning, not before ledger parsing. */
export function stripMachineSections(md: string): string {
  const visible: string[] = [];
  let hidden = false;
  for (const line of md.split('\n')) {
    const heading = line.match(/^###\s+(.+?)\s*$/);
    if (heading) {
      hidden = /^(?:Evidence ledger|Filing activity|Cited filings)$/i.test(heading[1]);
    }
    if (!hidden) visible.push(line);
  }
  return visible.join('\n');
}

export interface EditionSection {
  heading: string | null;
  content: string;
}

/** Sections that live in the CB for agent context but are not rendered
 * in the reader-facing newsletter article. "Cited filings" is the
 * producer-written per-filing summary appendix — it feeds the citations
 * tab (see citations.ts), never the article body. */
const HIDDEN_SECTIONS = /watchlist|data gaps|cited filings|filing activity|evidence ledger/i;

export function splitSections(md: string): EditionSection[] {
  const sections: EditionSection[] = [];
  let heading: string | null = null;
  let buf: string[] = [];
  for (const line of md.split('\n')) {
    const m = line.match(/^###\s+(.+)$/);
    if (m) {
      sections.push({ heading, content: buf.join('\n').trim() });
      heading = m[1].trim();
      buf = [];
    } else {
      buf.push(line);
    }
  }
  sections.push({ heading, content: buf.join('\n').trim() });
  return sections.filter(
    (s) =>
      (s.heading !== null || s.content.length > 0) &&
      !(s.heading && HIDDEN_SECTIONS.test(s.heading)),
  );
}

/** Bold headline of each numbered lead story — feeds the 30-second digest. */
export function leadHeadlines(md: string): string[] {
  const lead = splitSections(md).find(
    (s) => s.heading && /(?:lead stor|filing highlight)/i.test(s.heading),
  );
  if (!lead) return [];
  const out: string[] = [];
  for (const line of lead.content.split('\n')) {
    const m = line.trim().match(/^\d+\.\s+\*\*([\s\S]+?)\*\*/);
    if (m) {
      out.push(
        m[1]
          .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
          .replace(/`([^`]*)`/g, '$1')
          .trim(),
      );
    }
  }
  return out;
}

export function readMinutes(md: string): number {
  // Count only what the reader actually reads — hidden sections
  // (watchlist, data gaps, cited-filings appendix) don't add minutes.
  const visible = splitSections(md)
    .map((s) => s.content)
    .join('\n');
  const words = visible.split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 220));
}

export function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

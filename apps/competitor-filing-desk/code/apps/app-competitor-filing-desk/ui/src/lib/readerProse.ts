import { stripDataSourceCites } from './dataSources';

/**
 * Reader-facing prose net (2026-07-06): render-side normalization applied
 * to every edition body before markdown parsing. Editions are stored
 * verbatim; all transforms here are display-only and repeat on whatever
 * `content_md` the producer writes.
 *
 * 1. Data-source cites are stripped entirely (internal plumbing).
 * 2. Document filenames read as documents: extension dropped, underscores
 *    to spaces. Tracking-number-named documents ("ABCD-134985185.txt")
 *    collapse to the bare tracking number, which the filing linkifier
 *    then turns into a filing link — fixing the dangling ".txt p.6" bug.
 * 3. Legacy "watchlist" prose maps onto the Open-questions frame, matching
 *    the section rename in EditionBody.
 */

// "Name_Like_This.txt" / "SomeMemo.pdf" — not preceded by path/word chars,
// so URLs ("…/file.pdf") and mid-token hits are excluded.
const DOC_FILE_RE = /(?<![A-Za-z0-9./_-])([A-Za-z0-9][A-Za-z0-9_-]*)\.(?:txt|pdf|docx?|xlsx?)\b/g;

// Underscored document names without an extension
// ("Hawaii_General_Requirements_v13").
const DOC_UNDERSCORE_RE = /\b([A-Za-z][A-Za-z0-9-]*(?:_[A-Za-z0-9-]+){2,})\b/g;

const spaced = (name: string) => name.replace(/_+/g, ' ').replace(/\s+/g, ' ').trim();

function humanizeDocNames(md: string): string {
  return md
    .replace(DOC_FILE_RE, (_, name) => spaced(name))
    .replace(DOC_UNDERSCORE_RE, (_, name) => spaced(name));
}

// Legacy watchlist language → Open-questions language. Specific phrases
// first; bare "watchlist" falls back to the section's new name.
const OPEN_QUESTION_PHRASES: Array<[RegExp, string]> = [
  [/^###\s+Watchlist\s*$/gm, '### Open questions'],
  [/Dropped from (?:the )?watchlist/g, 'Question closed'],
  [/from Issue #(\d+) watchlist/g, 'an Issue #$1 open question'],
  [/on the watchlist clock/g, 'on the open-questions clock'],
  [/see watchlist/g, 'see Open questions'],
  [/\bwatchlist\b/gi, 'open questions'],
];

function openQuestionsLanguage(md: string): string {
  let out = md;
  for (const [re, sub] of OPEN_QUESTION_PHRASES) out = out.replace(re, sub);
  return out;
}

/** Loop-ledger closure phrases ("Question closed.") are producer
 * bookkeeping — the open/close record lives in the hidden Open-questions
 * section and loop memory, never in reader prose. */
function stripLedgerPhrases(md: string): string {
  return md.replace(/\s*\b(?:Question|Thread) closed\.?(?=\s|$)/g, '');
}

/** Full reader-facing pass; order matters (cites strip before doc names). */
export function readerProse(md: string): string {
  return stripLedgerPhrases(openQuestionsLanguage(humanizeDocNames(stripDataSourceCites(md))));
}

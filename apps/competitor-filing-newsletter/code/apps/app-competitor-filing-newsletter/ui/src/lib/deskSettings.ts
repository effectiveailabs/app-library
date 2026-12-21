/** What the interface knows about the desk. tools/configure.mjs writes it from manifest.json. */
export interface DeskSettings {
  /** The desk's name, shown as the masthead. */
  title: string;
  /** The lane labels joined by " · ", shown under the masthead. */
  scope: string;
  /** The About page's opening paragraph. */
  about: string;
  /** The customer's Effective address. Filing and artifact links open there. */
  tenantUrl: string;
  /** "All states", or the states the desk covers. Shown on every lane. */
  statesLabel: string;
  lanes: { id: string; label: string }[];
  /** SERFF tracking-number prefix -> named competitor. */
  carriers: Record<string, { carrier: string; note?: string }>;
  /** Source label -> group, for the Filings view's "New filings" filter. */
  sourceGroups: Record<string, string>;
}

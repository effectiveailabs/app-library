export interface Edition {
  id: number;
  issue_number: number;
  title: string;
  status: 'draft' | 'published' | 'frozen' | 'sent';
  content_md: string;
  html_artifact_id: string | null;
  cb_path: string | null;
  sent_at: string | null;
  created_at: string;
}

/** A lane id from manifest.json (`filingDesk.lanes[].id`). */
export type Lane = string;
export type ProductForm = 'HO3' | 'HO5' | 'HO6';
export type EvidenceSourceKind = 'filing' | 'artifact';
export type MarketRegime = 'admitted' | 'es' | 'unknown';
export type EvidenceRole = 'market' | 'benchmark';
export type FilingEventType =
  'new filing' | 'disposition' | 'new objection letter' | 'resolved objection thread';
export type NonfilingEventType =
  'launch' | 'expansion' | 'withdrawal' | 'regulatory decision' | 'market update' | 'reference';
export type EvidenceEventType = FilingEventType | NonfilingEventType;

export interface EvidenceProvenance {
  url?: string;
  retrieved_at: string;
  document?: string;
  page?: string;
}

export interface EvidenceItem {
  id: string;
  event_id: string;
  lane: Lane;
  source_kind: EvidenceSourceKind;
  filing_tracking_number?: string;
  artifact_id?: string;
  artifact_page?: number;
  event_type: EvidenceEventType;
  event_date: string;
  market_regime: MarketRegime;
  evidence_role: EvidenceRole;
  source_label: string;
  summary: string;
  provenance: EvidenceProvenance;
  legal_writer?: string;
  program?: string;
  state?: string;
  product_form?: ProductForm;
}

export interface EvidenceLedger {
  schema_version: 1;
  items: EvidenceItem[];
}

export interface Run {
  id: number;
  edition_id: number | null;
  kind: 'weekly_loop' | 'send' | 'reply_ingest';
  session_id: string | null;
  session_url: string | null;
  status: 'running' | 'succeeded' | 'failed';
  stats: Record<string, unknown>;
  started_at: string;
  finished_at: string | null;
}

export interface Feedback {
  id: number;
  edition_id: number | null;
  source: 'email' | 'app' | 'chat';
  sender_email: string | null;
  sender_name: string | null;
  body: string;
  status: 'new' | 'triaged' | 'incorporated';
  incorporated_in_edition: number | null;
  received_at: string;
}

export interface TrackingConfig {
  id: number;
  category: 'carrier' | 'state' | 'topic' | 'cadence';
  value: string;
  label: string | null;
  active: boolean;
  added_at: string;
}

/**
 * Type definitions for Document Compare.
 */

export interface DiffLine {
  text: string;
  type: 'equal' | 'delete' | 'insert' | 'empty';
}

export interface PageDiff {
  page: number;
  left: DiffLine[];
  right: DiffLine[];
  change_count: number;
}

export interface Change {
  id: string;
  type: 'addition' | 'deletion' | 'modification';
  page: number;
  original: string;
  revised: string;
  context: string;
  explanation?: string;
  coverage_effect?: 'broadens' | 'restricts' | 'clarifies' | 'editorial';
}

export interface DiffData {
  page_diffs: PageDiff[];
  changes: Change[];
  redline_html: string;
  total_pages: number;
  /** paged: page N against page N. full_text: each document as one text. */
  mode: 'paged' | 'full_text';
  page_count_a: number;
  page_count_b: number;
  /** Pages of the uploaded file left out: no readable text, or only copyright notices. */
  skipped_pages_a: number[];
  skipped_pages_b: number[];
}

// ── Coverage analysis and filing context, saved by the app's agent ──

export type CoverageClassification =
  'broadens' | 'restricts' | 'clarifies' | 'editorial' | 'new_form' | 'withdrawn';

export interface CoverageImpactSource {
  type: 'explanatory_memo' | 'form_pdf' | 'form_text' | 'filing_memo';
  serff: string;
  pages?: number[];
  edition?: string;
  section?: string;
  filing_designation?: string;
}

export interface CoverageImpact {
  classification: CoverageClassification;
  rationale: string;
  material_changes: string[];
  sources: CoverageImpactSource[];
}

export interface FormIdentity {
  form_number?: string;
  form_name?: string;
  edition_a?: string;
  edition_b?: string;
  supersedes?: string;
  mandatory?: boolean;
  filing_designation?: string;
  // Cross-form comparison fields (proprietary vs ISO)
  form_number_a?: string;
  form_number_b?: string;
  form_name_a?: string;
  form_name_b?: string;
  issuer_a?: string;
  issuer_b?: string;
}

export interface StateApproval {
  approved?: string[];
  filed?: string[];
  pending?: string[];
  disapproved?: string[];
  not_filed?: string[];
  unknown?: string[];
}

export interface Objection {
  state?: string;
  tracking?: string;
  date?: string;
  category?: string;
  quote?: string;
  carrier_response?: string;
  note?: string;
}

export interface InventoryEntry {
  form_number: string;
  title?: string;
  status: 'new' | 'revised' | 'withdrawn';
  theme?: string;
  child_comparison_id?: string | null;
}

export interface FilingContext {
  form_identity?: FormIdentity;
  state_approval?: StateApproval;
  objections?: Objection[];
  inventory?: InventoryEntry[];
  comparison_note?: string;
}

export interface ComparisonSummary {
  id: string;
  doc_a_name: string;
  doc_b_name: string;
  change_count: number;
  additions_count: number;
  deletions_count: number;
  modifications_count: number;
  status: 'uploading' | 'processing' | 'complete' | 'failed';
  error: string | null;
  page_count_a: number;
  page_count_b: number;
  created_at: string;
  /** Only the person who made a comparison can delete it. */
  can_delete: boolean;
}

export interface Comparison extends ComparisonSummary {
  diff_data: DiffData | null;
  coverage_impact: CoverageImpact | null;
  filing_context: FilingContext | null;
}

/** The public Effective SDK operations and response fields used by this app. */
export interface CatalogFiling {
  id: string;
  sourceReference: string;
  state: string;
  companyName: string | null;
  productName: string | null;
  typeOfInsurance: string | null;
  filingType: string | null;
  sourceStatus: string | null;
  submissionDate: string | null;
  rateImpact: {
    overallRateImpactPercent: number | null;
    overallIndicatedChangePercent: number | null;
  } | null;
  webUrl?: string;
}

export interface EffectiveApi {
  listFilings(input: {
    source: 'serff';
    state?: string;
    companyNameContains?: string;
    limit: number;
    cursor?: string;
  }): Promise<{ filings: CatalogFiling[]; nextCursor: string | null }>;
  listUsers(input: {
    search: string;
    limit: number;
  }): Promise<{ data: { id: string; email: string | null }[] }>;
  email: {
    send(input: {
      template: 'custom';
      to: string;
      subject: string;
      data: { body: string };
    }): Promise<{ messageId: string }>;
  };
}

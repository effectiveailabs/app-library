import type { CatalogFiling } from '../types/effective-api';
import type { AppContext } from './app-context';

export interface CatalogPage {
  filings: CatalogFiling[];
  nextCursor: string | null;
}

export async function readCatalog(params: URLSearchParams, api: AppContext['effective']['api']) {
  const state = params.get('state')?.trim().toUpperCase();
  const companyNameContains = params.get('company')?.trim();
  const cursor = params.get('cursor');
  if ((state && !/^[A-Z]{2}$/.test(state)) || (companyNameContains?.length ?? 0) > 180) {
    return Response.json({ error: 'Use a two-letter state code and a company name up to 180 characters.' }, { status: 400 });
  }
  if ((cursor?.length ?? 0) > 8192) {
    return Response.json({ error: 'Invalid catalog cursor.' }, { status: 400 });
  }

  try {
    const page = await api.listFilings({
      source: 'serff',
      limit: 25,
      ...(state ? { state } : {}),
      ...(companyNameContains ? { companyNameContains } : {}),
      ...(cursor ? { cursor } : {}),
    });
    const filings = page.filings.map((row) => ({
      id: row.id,
      sourceReference: row.sourceReference,
      state: row.state,
      companyName: row.companyName,
      productName: row.productName,
      typeOfInsurance: row.typeOfInsurance,
      filingType: row.filingType,
      sourceStatus: row.sourceStatus,
      submissionDate: row.submissionDate,
      rateImpact: row.rateImpact,
      webUrl: row.webUrl,
    }));
    return Response.json(
      { filings, nextCursor: page.nextCursor } satisfies CatalogPage,
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  } catch (cause) {
    const detail = cause instanceof Error ? cause.message : '';
    const upstreamStatus = /^Effective API operation failed \((\d{3})\)/.exec(detail)?.[1];
    if (upstreamStatus === '403') {
      return Response.json({ error: 'Effective denied access to the SERFF catalog.' }, { status: 403 });
    }
    if (upstreamStatus === '400' && cursor) {
      return Response.json(
        { error: 'This page is no longer available. Apply filters to start from the first page.' },
        { status: 400 },
      );
    }
    return Response.json({ error: 'The SERFF catalog is temporarily unavailable.' }, { status: 502 });
  }
}

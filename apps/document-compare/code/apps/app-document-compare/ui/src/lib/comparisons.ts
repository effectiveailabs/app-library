import { type QueryClient, queryOptions, useQuery } from '@tanstack/react-query';
import type { Comparison, ComparisonSummary } from '../types';
import { apiFetch } from './api';

const POLL_MS = 2_000;
// The agent can add its analysis to a finished comparison while someone has it open.
const ANALYSIS_POLL_MS = 10_000;

/** Call an API route, turning an error answer into an Error with the server's message. */
async function request(path: string, init?: RequestInit): Promise<Response> {
  const res = await apiFetch(path, init);
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new Error(body?.error ?? `Request failed (HTTP ${res.status})`);
  }
  return res;
}

export function useComparisons() {
  return useQuery<ComparisonSummary[]>({
    queryKey: ['comparisons'],
    queryFn: async () => (await (await request('comparisons')).json()).comparisons,
    refetchInterval: (query) =>
      query.state.data?.some((c) => c.status === 'processing') ? POLL_MS : false,
  });
}

export function useComparison(id: string) {
  return useQuery<Comparison>({
    queryKey: ['comparison', id],
    queryFn: async () => (await request(`comparisons/${id}`)).json(),
    refetchInterval: (query) =>
      query.state.data?.status === 'processing'
        ? POLL_MS
        : query.state.data?.status === 'complete'
          ? ANALYSIS_POLL_MS
          : false,
  });
}

export async function deleteComparison(id: string): Promise<void> {
  await request(`comparisons/${id}`, { method: 'DELETE' });
}

function toDataUrl(data: Blob, name: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error(`${name} could not be read.`));
    reader.readAsDataURL(data);
  });
}

/** Upload two PDFs and start comparing them. Returns the comparison's ID while it is processing. */
export async function createComparison(fileA: File, fileB: File, fullText: boolean) {
  const created = await request('comparisons', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name_a: fileA.name, name_b: fileB.name, full_text: fullText }),
  });
  const { id } = (await created.json()) as { id: string };
  for (const [side, file] of [
    ['a', fileA],
    ['b', fileB],
  ] as const) {
    await request(`comparisons/${id}/documents/${side}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'text/plain' },
      body: (await toDataUrl(file, file.name)).split(',')[1] ?? '',
    });
  }
  await request(`comparisons/${id}/start`, { method: 'POST' });
  return id;
}

export interface PageRef {
  comparisonId: string;
  doc: 'a' | 'b';
  page: number;
  /** Without the change highlights. */
  clean: boolean;
}

// An <img> can't send the app's sign-in, so page images are fetched here and shown as data URLs.
function pageImageOptions({ comparisonId, doc, page, clean }: PageRef) {
  return queryOptions({
    queryKey: ['page-image', comparisonId, doc, page, clean],
    queryFn: async () => {
      const path = `comparisons/${comparisonId}/pages/${doc}/${page}?clean=${clean ? 1 : 0}`;
      return toDataUrl(await (await request(path)).blob(), 'The page image');
    },
    staleTime: Number.POSITIVE_INFINITY,
  });
}

export function prefetchPageImage(queryClient: QueryClient, ref: PageRef) {
  void queryClient.prefetchQuery(pageImageOptions(ref));
}

export function usePageImage(ref: PageRef) {
  return useQuery(pageImageOptions(ref));
}

import { useQuery } from '@tanstack/react-query';
import { apiFetch } from './api';
import type { Edition, Feedback, Run, TrackingConfig } from './types';

async function fetchApi<T>(path: string): Promise<T> {
  const res = await apiFetch(path);
  if (!res.ok) throw new Error(`API ${path} failed: ${res.status}`);
  return res.json() as Promise<T>;
}

export function useEditions() {
  return useQuery({
    queryKey: ['editions'],
    queryFn: () => fetchApi<Edition[]>('editions'),
  });
}

export function useRuns() {
  return useQuery({
    queryKey: ['runs'],
    queryFn: () => fetchApi<Run[]>('runs'),
  });
}

export function useFeedback() {
  return useQuery({
    queryKey: ['feedback'],
    queryFn: () => fetchApi<Feedback[]>('feedback'),
  });
}

export function useTrackingConfig() {
  return useQuery({
    queryKey: ['tracking_config'],
    queryFn: () => fetchApi<TrackingConfig[]>('tracking_config'),
  });
}

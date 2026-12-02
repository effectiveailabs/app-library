import { authenticatedAppFetch } from './appAuth';

/**
 * URL and authenticated fetch helpers for the Apps v2 TypeScript API.
 *
 * Use `apiFetch` for every application API request. In a deployed app it
 * exchanges the user's Effective sign-in for a short-lived, app-scoped
 * credential and sends it only to this origin's `/api/*` surface. In an
 * Effective agent session's preview, requests go to the preview directly.
 * Pass an endpoint-relative path such as `records` or `forecast?city=London`.
 * This helper adds `/api/`; including `/api/` in the argument doubles the prefix.
 */

export function apiUrl(path: string): string {
  return new URL(`api/${path.replace(/^\/+/, '')}`, document.baseURI).href;
}

export function apiFetch(path: string, init?: RequestInit): Promise<Response> {
  return authenticatedAppFetch(apiUrl(path), init);
}

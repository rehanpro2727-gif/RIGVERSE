// RIGVERSE — API client
// Thin wrapper around fetch for the Express backend (port 4000).
// All endpoints are mounted under /api/v1.
const API_BASE = process.env.NEXT_PUBLIC_API_BASE ?? 'http://localhost:4000';

export const API_PREFIX = '/api/v1';

export async function apiFetch<T = unknown>(
  path: string,
  init?: RequestInit,
): Promise<{ success: boolean; data: T; error?: string; meta?: any }> {
  const url = path.startsWith('http') ? path : `${API_BASE}${path}`;
  // Spread init first: a later `...init` would replace the merged headers whenever the caller passes any.
  const headers = new Headers(init?.headers);
  if (!headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  const res = await fetch(url, { ...init, headers });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(json?.error ?? `Request failed (${res.status})`);
  }
  return json;
}

export function apiUrl(path: string) {
  return `${API_BASE}${path}`;
}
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
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    ...init,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(json?.error ?? `Request failed (${res.status})`);
  }
  return json;
}

export function apiUrl(path: string) {
  return `${API_BASE}${path}`;
}
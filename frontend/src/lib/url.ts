import type { KeyValueRow } from '@/types';
import { uid } from './ids';

/**
 * URL helpers that tolerate `{{variable}}` placeholders, which `new URL()`
 * cannot parse. Everything works on the raw string instead.
 */

export interface ParsedUrl {
  /** Scheme + host + path, without query and fragment. */
  base: string;
  query: string;
  fragment: string;
}

export function splitUrl(url: string): ParsedUrl {
  const trimmed = url.trim();
  const hashIndex = trimmed.indexOf('#');
  const beforeHash = hashIndex >= 0 ? trimmed.slice(0, hashIndex) : trimmed;
  const fragment = hashIndex >= 0 ? trimmed.slice(hashIndex + 1) : '';
  const queryIndex = beforeHash.indexOf('?');
  const base = queryIndex >= 0 ? beforeHash.slice(0, queryIndex) : beforeHash;
  const query = queryIndex >= 0 ? beforeHash.slice(queryIndex + 1) : '';
  return { base, query, fragment };
}

export interface QueryPair {
  key: string;
  value: string;
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value.replace(/\+/g, ' '));
  } catch {
    return value;
  }
}

/** Encodes a component unless it contains an environment variable placeholder. */
export function safeEncode(value: string): string {
  return value.includes('{{') ? value : encodeURIComponent(value);
}

export function parseQuery(query: string): QueryPair[] {
  if (!query) return [];
  return query.split('&').map((pair) => {
    const eq = pair.indexOf('=');
    const rawKey = eq >= 0 ? pair.slice(0, eq) : pair;
    const rawValue = eq >= 0 ? pair.slice(eq + 1) : '';
    return { key: safeDecode(rawKey), value: safeDecode(rawValue) };
  });
}

export function stringifyQuery(pairs: QueryPair[]): string {
  return pairs
    .filter((p) => p.key !== '')
    .map((p) => `${safeEncode(p.key)}${p.value === '' ? '' : `=${safeEncode(p.value)}`}`)
    .join('&');
}

export function buildUrl(base: string, query: string, fragment: string): string {
  return `${base}${query ? `?${query}` : ''}${fragment ? `#${fragment}` : ''}`;
}

export function isValidHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return (parsed.protocol === 'http:' || parsed.protocol === 'https:') && parsed.hostname.length > 0;
  } catch {
    return false;
  }
}

/** Removes obviously dangerous schemes before we even try to resolve variables. */
export function hasUnsafeScheme(url: string): boolean {
  const match = /^\s*([a-z][a-z0-9+.-]*):/i.exec(url);
  if (!match) return false;
  const scheme = match[1].toLowerCase();
  return scheme !== 'http' && scheme !== 'https';
}

/**
 * Rebuilds the parameter rows from the query string of a URL. Rows that still
 * exist (same key + value) keep their id, description and enabled state.
 */
export function syncParamsFromUrl(url: string, currentRows: KeyValueRow[]): KeyValueRow[] {
  const { query } = splitUrl(url);
  const pairs = parseQuery(query);
  const used = new Set<string>();
  return pairs.map((pair) => {
    const existing = currentRows.find(
      (row) => !used.has(row.id) && row.key === pair.key && row.value === pair.value,
    );
    if (existing) {
      used.add(existing.id);
      return existing;
    }
    return { id: uid('row'), key: pair.key, value: pair.value, description: '', enabled: true };
  });
}

/** Rewrites the URL so its query string mirrors the parameter rows (all rows, including disabled ones). */
export function applyParamsToUrl(url: string, rows: KeyValueRow[]): string {
  const { base, fragment } = splitUrl(url);
  return buildUrl(base, stringifyQuery(rows.map((r) => ({ key: r.key, value: r.value }))), fragment);
}

/** Appends one query parameter to an already-resolved URL. */
export function appendQueryParam(url: string, key: string, value: string): string {
  const { base, query, fragment } = splitUrl(url);
  const pairs = parseQuery(query);
  pairs.push({ key, value });
  return buildUrl(base, stringifyQuery(pairs), fragment);
}

export function stripQuery(url: string): string {
  const { base, fragment } = splitUrl(url);
  return buildUrl(base, '', fragment);
}

/** Suggests a file name for downloads based on the response URL and content type. */
export function suggestFileName(url: string, extension: string): string {
  const { base } = splitUrl(url);
  const segments = base.split('/').filter(Boolean);
  const lastSegment = segments.pop() ?? 'response';
  // "/users/1" → "users_1" reads better than "1".
  const previous = segments.pop();
  const candidate = /^\d+$/.test(lastSegment) && previous && !/^\d+$/.test(previous) ? `${previous}_${lastSegment}` : lastSegment;
  const cleaned = candidate.replace(/[^a-zA-Z0-9._-]+/g, '_').replace(/^_+|_+$/g, '');
  const known = /\.(json|html?|xml|css|m?js|csv|txt|pdf|ya?ml|zip|png|jpe?g|gif|svg|webp|ico|mp4|mp3)$/i;
  return `${cleaned || 'response'}${known.test(cleaned) ? '' : `.${extension}`}`;
}

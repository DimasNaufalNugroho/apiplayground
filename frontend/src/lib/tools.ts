/** Developer tools: UUID, Base64, URL encoding, JWT decoding, JSON → table and timestamp conversion. */
import { base64DecodeUtf8, base64EncodeUtf8, looksLikeBase64, toBase64Url, uuidV4 } from './encoding';
import { parseJson } from './json';

/* ------------------------------- UUID ------------------------------- */

export function generateUuid(): string {
  return uuidV4();
}

export function generateUuids(count: number): string[] {
  const safe = Math.min(Math.max(1, Math.floor(count) || 1), 50);
  return Array.from({ length: safe }, () => uuidV4());
}

export function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value.trim());
}

/* ------------------------------ Base64 ------------------------------ */

export function encodeBase64(text: string): string {
  return base64EncodeUtf8(text);
}

export function decodeBase64(text: string): { ok: true; value: string } | { ok: false; error: string } {
  const trimmed = text.trim();
  if (!trimmed) return { ok: true, value: '' };
  if (!looksLikeBase64(trimmed)) {
    return { ok: false, error: 'Input is not valid Base64 (or Base64url). Remove whitespace and non-alphabet characters.' };
  }
  try {
    return { ok: true, value: base64DecodeUtf8(trimmed) };
  } catch {
    return { ok: false, error: 'Input is not valid Base64.' };
  }
}

/* ----------------------------- URL encode ----------------------------- */

export function urlEncode(text: string, mode: 'component' | 'uri' = 'component'): string {
  return mode === 'component' ? encodeURIComponent(text) : encodeURI(text);
}

export function urlDecode(text: string): { ok: true; value: string } | { ok: false; error: string } {
  try {
    return { ok: true, value: decodeURIComponent(text.replace(/\+/g, ' ')) };
  } catch {
    return { ok: false, error: 'Input is not a valid percent-encoded string.' };
  }
}

/* ------------------------------- JWT ------------------------------- */

export interface JwtDecoded {
  ok: boolean;
  error?: string;
  header?: Record<string, unknown>;
  payload?: Record<string, unknown>;
  signature?: string;
  headerJson?: string;
  payloadJson?: string;
  /** Standard time claims converted to readable dates. */
  times?: { iat?: string; nbf?: string; exp?: string };
  expired?: boolean;
}

export function decodeJwt(token: string): JwtDecoded {
  const trimmed = token.trim().replace(/^Bearer\s+/i, '');
  const parts = trimmed.split('.');
  if (parts.length !== 3) {
    return { ok: false, error: 'A JWT has three dot-separated parts: header.payload.signature.' };
  }
  try {
    const header = JSON.parse(base64DecodeUtf8(parts[0]));
    const payload = JSON.parse(base64DecodeUtf8(parts[1]));
    const signature = parts[2];
    const times: JwtDecoded['times'] = {};
    const fmt = (seconds: unknown) =>
      typeof seconds === 'number' ? new Date(seconds * 1000).toLocaleString() : undefined;
    times.iat = fmt(payload.iat);
    times.nbf = fmt(payload.nbf);
    times.exp = fmt(payload.exp);
    return {
      ok: true,
      header,
      payload,
      signature,
      headerJson: JSON.stringify(header, null, 2),
      payloadJson: JSON.stringify(payload, null, 2),
      times,
      expired: typeof payload.exp === 'number' ? payload.exp * 1000 < Date.now() : undefined,
    };
  } catch {
    return { ok: false, error: 'Could not decode the token — header and payload must be Base64url-encoded JSON.' };
  }
}

export function base64UrlEncode(text: string): string {
  return toBase64Url(base64EncodeUtf8(text));
}

/* --------------------------- JSON → table --------------------------- */

export type TableCell = string | number | boolean | null;

export interface TableData {
  columns: string[];
  rows: TableCell[][];
  description: string;
}

export function jsonToTable(text: string): { ok: true; data: TableData } | { ok: false; error: string } {
  const parsed = parseJson(text);
  if (!parsed.ok) return { ok: false, error: parsed.message };
  return { ok: true, data: toTable(parsed.data) };
}

function cell(value: unknown): TableCell {
  if (value === null || value === undefined) return null;
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') return value;
  return JSON.stringify(value);
}

export function toTable(data: unknown): TableData {
  if (Array.isArray(data)) {
    if (data.length === 0) return { columns: [], rows: [], description: 'Empty array' };
    if (data.every((item) => item !== null && typeof item === 'object' && !Array.isArray(item))) {
      const columns: string[] = [];
      for (const item of data as Array<Record<string, unknown>>) {
        for (const key of Object.keys(item)) {
          if (!columns.includes(key)) columns.push(key);
        }
      }
      const rows = (data as Array<Record<string, unknown>>).map((item) => columns.map((c) => cell(item[c])));
      return { columns, rows, description: `Array of ${data.length} objects` };
    }
    return { columns: ['value'], rows: data.map((item) => [cell(item)]), description: `Array of ${data.length} values` };
  }
  if (data !== null && typeof data === 'object') {
    const entries = Object.entries(data as Record<string, unknown>);
    return { columns: ['key', 'value'], rows: entries.map(([k, v]) => [k, cell(v)]), description: 'Object (key / value)' };
  }
  return { columns: ['value'], rows: [[cell(data)]], description: 'Single value' };
}

/* ----------------------------- Timestamp ----------------------------- */

export interface TimestampInfo {
  unixSeconds: number;
  unixMillis: number;
  iso: string;
  utc: string;
  local: string;
  relative: string;
  weekday: string;
}

export function fromUnix(input: number): TimestampInfo {
  const millis = Math.abs(input) < 1e12 ? Math.round(input * 1000) : Math.round(input);
  const date = new Date(millis);
  return {
    unixSeconds: Math.floor(millis / 1000),
    unixMillis: millis,
    iso: date.toISOString(),
    utc: date.toUTCString(),
    local: date.toLocaleString(),
    relative: relative(date.getTime()),
    weekday: date.toLocaleDateString(undefined, { weekday: 'long' }),
  };
}

export function fromDateInput(input: string): TimestampInfo | null {
  const ms = Date.parse(input);
  if (Number.isNaN(ms)) return null;
  return fromUnix(ms);
}

export function currentTimestamp(): TimestampInfo {
  return fromUnix(Date.now());
}

function relative(ts: number, now = Date.now()): string {
  const diff = ts - now;
  const abs = Math.abs(diff) / 1000;
  const suffix = diff < 0 ? 'ago' : 'from now';
  if (abs < 60) return `${Math.round(abs)} seconds ${suffix}`;
  if (abs < 3600) return `${Math.round(abs / 60)} minutes ${suffix}`;
  if (abs < 86_400) return `${Math.round(abs / 3600)} hours ${suffix}`;
  if (abs < 86_400 * 365) return `${Math.round(abs / 86_400)} days ${suffix}`;
  return `${(abs / (86_400 * 365)).toFixed(1)} years ${suffix}`;
}

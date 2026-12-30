import type { HeaderPair, ResponseKind, ResponseRecord } from '@/types';
import { statusTextFor } from './format';
import { parseJson } from './json';

export interface BodyReadResult {
  body: string;
  truncated: boolean;
  bytesRead: number;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const step = 0x8000;
  for (let i = 0; i < bytes.length; i += step) {
    binary += String.fromCharCode(...bytes.subarray(i, i + step));
  }
  return btoa(binary);
}

/**
 * Reads a response body up to `maxBytes`. Anything beyond the limit is discarded and flagged.
 * Binary bodies (images) are kept as Base64 so they can be previewed.
 */
export async function readBodyWithLimit(response: Response, maxBytes: number): Promise<BodyReadResult> {
  const contentType = response.headers.get('content-type') ?? '';
  const isBinary = contentType.toLowerCase().startsWith('image/');
  if (!response.body) {
    const text = await response.text();
    return { body: text, truncated: false, bytesRead: new TextEncoder().encode(text).length };
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let received = 0;
  let truncated = false;

  for (;;) {
    const { done, value } = await reader.read();
    if (done || value === undefined) break;
    if (received + value.byteLength > maxBytes) {
      const keep = Math.max(0, maxBytes - received);
      if (keep > 0) chunks.push(value.slice(0, keep));
      received += value.byteLength;
      truncated = true;
      await reader.cancel().catch(() => undefined);
      break;
    }
    chunks.push(value);
    received += value.byteLength;
  }

  const total = chunks.reduce((sum, c) => sum + c.byteLength, 0);
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  if (isBinary) {
    return { body: bytesToBase64(merged), truncated, bytesRead: received };
  }
  let body: string;
  try {
    body = new TextDecoder('utf-8', { fatal: true }).decode(merged);
  } catch {
    body = new TextDecoder('utf-8').decode(merged);
  }
  return { body, truncated, bytesRead: received };
}

export interface KindDetection {
  kind: ResponseKind;
  json?: unknown;
}

export function detectKind(contentType: string, body: string): KindDetection {
  const type = contentType.split(';')[0].trim().toLowerCase();
  if (type.startsWith('image/')) return { kind: 'image' };
  if (type === 'text/html' || type === 'application/xhtml+xml') return { kind: 'html' };
  if (type.includes('xml')) return { kind: 'xml' };
  const looksJson = type.includes('json') || (!type && /^\s*[[{]/.test(body)) || type.startsWith('text/');
  if (looksJson && /^\s*[[{]/.test(body)) {
    const parsed = parseJson(body);
    if (parsed.ok) return { kind: 'json', json: parsed.data };
  }
  if (type.startsWith('text/') || type === 'application/javascript' || type.includes('csv')) return { kind: 'text' };
  if (type === '') return { kind: /^\s*[[{]/.test(body) ? 'text' : 'text' };
  return { kind: 'other' };
}

export function toHeaderPairs(headers: Headers): HeaderPair[] {
  const pairs: HeaderPair[] = [];
  headers.forEach((value, name) => {
    pairs.push({ name, value });
  });
  return pairs;
}

export function buildResponseRecord(input: {
  status: number;
  statusText?: string;
  headers: HeaderPair[];
  body: string;
  bytesRead: number;
  contentLength: number | null;
  truncated: boolean;
  time: number;
  finalUrl: string;
  redirected: boolean;
  viaProxy: boolean;
}): ResponseRecord {
  const contentType = input.headers.find((h) => h.name.toLowerCase() === 'content-type')?.value ?? '';
  const { kind, json } = detectKind(contentType, input.body);
  let size = input.bytesRead;
  let sizeSource: ResponseRecord['sizeSource'] = 'measured';
  if (input.contentLength !== null && (input.truncated || input.bytesRead === 0)) {
    size = input.contentLength;
    sizeSource = 'content-length';
  }
  return {
    status: input.status,
    statusText: input.statusText || statusTextFor(input.status),
    time: input.time,
    size,
    sizeSource,
    headers: input.headers,
    body: input.body,
    truncated: input.truncated,
    contentType,
    kind,
    json,
    fromCache: false,
    redirected: input.redirected,
    finalUrl: input.finalUrl,
    viaProxy: input.viaProxy,
  };
}

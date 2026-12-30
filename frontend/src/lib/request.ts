import type { AppSettings, HeaderPair, HttpMethod, RequestConfig } from '@/types';
import { base64EncodeUtf8 } from './encoding';
import { resolveVariables, type ResolvedVariable } from './env';
import { isSensitiveHeader, maskSecret } from './sensitive';
import { appendQueryParam, buildUrl, isValidHttpUrl, hasUnsafeScheme, parseQuery, splitUrl, stringifyQuery } from './url';

/**
 * Pure request builder: turns the UI configuration + environment variables into
 * the exact URL, headers and body that will be sent. No side effects, fully testable.
 */

export interface BuiltRequest {
  url: string;
  headers: HeaderPair[];
  /** Same headers with sensitive values masked, for display only. */
  displayHeaders: HeaderPair[];
  body: string | null;
  /** Header names the browser refuses to let JavaScript set. */
  ignoredHeaders: string[];
  warnings: string[];
  unresolved: string[];
  /** Set when the request cannot be sent at all. */
  fatal?: string;
}

/** Headers that browsers silently drop when set from JavaScript. */
const BROWSER_RESTRICTED_HEADERS = new Set([
  'user-agent',
  'origin',
  'referer',
  'cookie',
  'host',
  'connection',
  'content-length',
  'accept-charset',
  'accept-encoding',
  'access-control-request-headers',
  'access-control-request-method',
  'date',
  'dnt',
  'expect',
  'keep-alive',
  'priority',
  'set-cookie',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
  'via',
]);

export function isBrowserRestrictedHeader(name: string): boolean {
  const lower = name.trim().toLowerCase();
  return BROWSER_RESTRICTED_HEADERS.has(lower) || lower.startsWith('sec-') || lower.startsWith('proxy-');
}

export const BODYLESS_METHODS: readonly HttpMethod[] = ['GET'];

export function buildRequest(config: RequestConfig, variables: ResolvedVariable[]): BuiltRequest {
  const unresolved = new Set<string>();
  const warnings: string[] = [];
  const ignoredHeaders: string[] = [];

  const resolve = (text: string): string => {
    const result = resolveVariables(text, variables);
    result.unresolved.forEach((name) => unresolved.add(name));
    return result.text;
  };

  // --- URL & query parameters ---
  // Parameters typed directly in the URL are kept; rows from the Params tab override same-named pairs.
  const { base, query: inlineQuery, fragment } = splitUrl(config.url);
  const resolvedBase = resolve(base).trim();
  const inlinePairs = parseQuery(inlineQuery).map((pair) => ({ key: resolve(pair.key).trim(), value: resolve(pair.value) }));
  const rowPairs = config.params
    .filter((row) => row.enabled && row.key.trim() !== '')
    .map((row) => ({ key: resolve(row.key).trim(), value: resolve(row.value) }));
  const rowKeys = new Set(rowPairs.map((pair) => pair.key));
  const queryPairs = [...inlinePairs.filter((pair) => pair.key !== '' && !rowKeys.has(pair.key)), ...rowPairs];
  let url = buildUrl(resolvedBase, stringifyQuery(queryPairs), resolve(fragment));

  if (hasUnsafeScheme(url)) {
    return {
      url,
      headers: [],
      displayHeaders: [],
      body: null,
      ignoredHeaders,
      warnings,
      unresolved: [...unresolved],
      fatal: 'Only http:// and https:// URLs can be requested.',
    };
  }

  // --- Headers (case-insensitive map, original casing preserved) ---
  const headerMap = new Map<string, HeaderPair>();
  const setHeader = (name: string, value: string) => {
    headerMap.set(name.toLowerCase(), { name, value });
  };

  for (const row of config.headers) {
    if (!row.enabled || row.key.trim() === '') continue;
    const name = resolve(row.key).trim();
    const value = resolve(row.value);
    if (!name) continue;
    if (isBrowserRestrictedHeader(name)) {
      ignoredHeaders.push(name);
      continue;
    }
    setHeader(name, value);
  }

  // --- Authorization ---
  const auth = config.auth;
  if (auth.type === 'bearer') {
    setHeader('Authorization', `Bearer ${resolve(auth.bearerToken).trim()}`);
  } else if (auth.type === 'basic') {
    const username = resolve(auth.basicUsername);
    const password = resolve(auth.basicPassword);
    setHeader('Authorization', `Basic ${base64EncodeUtf8(`${username}:${password}`)}`);
  } else if (auth.type === 'apikey') {
    const keyName = resolve(auth.apiKeyKey).trim() || 'X-API-Key';
    const keyValue = resolve(auth.apiKeyValue);
    if (auth.apiKeyIn === 'header') {
      setHeader(keyName, keyValue);
    } else {
      url = appendQueryParam(url, keyName.toLowerCase() === 'x-api-key' ? 'api_key' : keyName, keyValue);
    }
  }

  // --- Body ---
  let body: string | null = null;
  const canHaveBody = !BODYLESS_METHODS.includes(config.method);
  const { type, raw, form } = config.body;

  if (!canHaveBody && type !== 'none') {
    warnings.push(`${config.method} requests cannot carry a body in the browser — the body was skipped.`);
  }

  if (canHaveBody && type === 'json') {
    body = resolve(raw);
    if (body.trim() !== '' && !headerMap.has('content-type')) setHeader('Content-Type', 'application/json');
  } else if (canHaveBody && type === 'text') {
    body = resolve(raw);
    if (body !== '' && !headerMap.has('content-type')) setHeader('Content-Type', 'text/plain');
  } else if (canHaveBody && type === 'form') {
    const pairs = form
      .filter((row) => row.enabled && row.key.trim() !== '')
      .map((row) => ({ key: resolve(row.key), value: resolve(row.value) }));
    body = stringifyQuery(pairs);
    if (!headerMap.has('content-type')) setHeader('Content-Type', 'application/x-www-form-urlencoded');
  }

  // --- Validation ---
  if (!isValidHttpUrl(url)) {
    warnings.push(
      'The URL is not a valid http(s) address. Check for typos, or define the highlighted variables in the active environment.',
    );
  }
  for (const header of headerMap.values()) {
    if (/[\r\n\0]/.test(header.value)) {
      warnings.push(`Header "${header.name}" contains a line break, which browsers reject.`);
    }
  }

  const headers = [...headerMap.values()];
  const displayHeaders = headers.map((h) =>
    isSensitiveHeader(h.name) ? { name: h.name, value: maskSecret(h.value) } : h,
  );

  return {
    url,
    headers,
    displayHeaders,
    body,
    ignoredHeaders,
    warnings,
    unresolved: [...unresolved],
  };
}

/** Human readable list of what will actually be sent, used by the "pending request" warnings UI. */
export function summarizeRequest(built: BuiltRequest, settings: AppSettings): string[] {
  const notes: string[] = [...built.warnings];
  if (built.unresolved.length > 0) {
    notes.push(`Unresolved variables: ${built.unresolved.map((v) => `{{${v}}}`).join(', ')}`);
  }
  if (built.ignoredHeaders.length > 0) {
    notes.push(`Browser restricted headers ignored: ${built.ignoredHeaders.join(', ')}`);
  }
  if (settings.proxyEnabled) {
    notes.push('Requests are routed through your proxy — headers (including credentials) pass through that server.');
  }
  return notes;
}

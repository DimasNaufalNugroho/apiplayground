import { DEFAULT_PROXY_URL } from '@/config';
import type {
  AppSettings,
  ExchangeError,
  ExchangeRecord,
  ExchangeRequest,
  HeaderPair,
  HttpMethod,
  RequestConfig,
} from '@/types';
import { base64DecodeUtf8 } from './encoding';
import type { ResolvedVariable } from './env';
import { formatDuration } from './format';
import { uid } from './ids';
import { byteLength } from './json';
import { buildRequest } from './request';
import { buildResponseRecord, readBodyWithLimit, toHeaderPairs } from './response';
import { isValidHttpUrl } from './url';

/**
 * HTTP client. Sends the built request either directly from the browser or
 * through an optional self-hosted proxy, and always resolves to an
 * `ExchangeRecord` (it never throws) so the UI can render every outcome.
 */

export interface ExecuteOptions {
  settings: AppSettings;
  variables: ResolvedVariable[];
  signal?: AbortSignal;
}

export const CORS_HINT =
  'The browser blocked or could not complete the request. Common causes: the API does not send CORS headers ' +
  '(Access-Control-Allow-Origin), the server is unreachable, you are offline, a browser extension intercepted the request, ' +
  'or an HTTPS page is calling an HTTP endpoint (mixed content). ' +
  'Tip: enable the proxy in Settings to route the request through the bundled PHP backend, or test against a CORS-enabled API.';

export async function executeRequest(config: RequestConfig, options: ExecuteOptions): Promise<ExchangeRecord> {
  const built = buildRequest(config, options.variables);
  const request: ExchangeRequest = {
    method: config.method,
    url: built.url,
    headers: built.displayHeaders,
    bodyPreview: built.body ? built.body.slice(0, 4000) : null,
    bodySize: built.body ? byteLength(built.body) : 0,
    ignoredHeaders: built.ignoredHeaders,
  };
  const record: ExchangeRecord = { id: uid('x'), startedAt: Date.now(), request };

  if (built.fatal) {
    return { ...record, error: { kind: 'invalid-url', message: built.fatal } };
  }
  if (!isValidHttpUrl(built.url)) {
    const hint =
      built.unresolved.length > 0
        ? `Define ${built.unresolved.map((v) => `{{${v}}}`).join(', ')} in the active environment, or remove the placeholders.`
        : 'Check the URL for typos. It must start with http:// or https:// and include a host.';
    return { ...record, error: { kind: 'invalid-url', message: 'The URL is not a valid http(s) address.', hint } };
  }

  const started = performance.now();
  const transport = { method: config.method, url: built.url, headers: built.headers, body: built.body };
  // The proxy adds its own round-trip, so give it a little more headroom than the upstream timeout.
  const arm = armTimeout(options, options.settings.proxyEnabled ? 5_000 : 0);

  try {
    if (arm.state.externallyAborted) {
      return { ...record, error: { kind: 'cancelled', message: 'Request cancelled.' } };
    }
    const response = options.settings.proxyEnabled
      ? await viaProxy(transport, options, arm.signal)
      : await viaFetch(transport, options, arm.signal, started);
    return { ...record, response };
  } catch (error) {
    return { ...record, error: toExchangeError(error, arm.state, options.settings) };
  } finally {
    arm.release();
  }
}

interface TransportRequest {
  method: HttpMethod;
  url: string;
  headers: HeaderPair[];
  body: string | null;
}

/* ------------------------------ Direct fetch ------------------------------ */

async function viaFetch(
  req: TransportRequest,
  options: ExecuteOptions,
  signal: AbortSignal,
  started: number,
) {
  const headers = new Headers();
  for (const header of req.headers) headers.set(header.name, header.value);

  const response = await fetch(req.url, {
    method: req.method,
    headers,
    body: req.body ?? undefined,
    signal,
    redirect: options.settings.followRedirects ? 'follow' : 'manual',
    credentials: 'omit',
  });

  const headerPairs = toHeaderPairs(response.headers);
  const lengthHeader = response.headers.get('content-length');
  const contentLength = lengthHeader !== null && /^\d+$/.test(lengthHeader.trim()) ? Number(lengthHeader) : null;
  const time = performance.now() - started;

  if (response.type === 'opaqueredirect') {
    return buildResponseRecord({
      status: 0,
      statusText: 'Redirect (not followed)',
      headers: headerPairs,
      body: '',
      bytesRead: 0,
      contentLength: null,
      truncated: false,
      time,
      finalUrl: req.url,
      redirected: true,
      viaProxy: false,
    });
  }

  const { body, bytesRead, truncated } = await readBodyWithLimit(response, options.settings.maxResponseSize);
  return buildResponseRecord({
    status: response.status,
    statusText: response.statusText,
    headers: headerPairs,
    body,
    bytesRead,
    contentLength,
    truncated,
    time: performance.now() - started,
    finalUrl: response.url || req.url,
    redirected: response.redirected,
    viaProxy: false,
  });
}

/* --------------------------------- Proxy --------------------------------- */

interface ProxyPayload {
  data?: {
    status: number;
    statusText?: string;
    headers?: Array<{ name: string; value: string }>;
    body?: string;
    bodyEncoding?: 'utf8' | 'base64';
    truncated?: boolean;
    time?: number;
    size?: number;
  };
  error?: { message?: string };
}

class ProxyError extends Error {
  constructor(
    message: string,
    readonly hint?: string,
  ) {
    super(message);
  }
}

async function viaProxy(req: TransportRequest, options: ExecuteOptions, signal: AbortSignal) {
  const proxyUrl = options.settings.proxyUrl.trim() || DEFAULT_PROXY_URL;
  if (!isValidHttpUrl(proxyUrl)) {
    throw new ProxyError(`The proxy URL "${proxyUrl}" is not a valid http(s) address.`, 'Update it in Settings → Proxy.');
  }

  let response: Response;
  try {
    response = await fetch(proxyUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        method: req.method,
        url: req.url,
        headers: Object.fromEntries(req.headers.map((h) => [h.name, h.value])),
        body: req.body,
        timeout: Math.max(1, Math.ceil(options.settings.timeout / 1000)),
      }),
      signal,
    });
  } catch (error) {
    if (signal.aborted) throw error;
    throw new ProxyError(
      `Could not reach the proxy at ${proxyUrl}.`,
      'Start the bundled backend (php -S 127.0.0.1:8080 -t public public/index.php) or update the proxy URL in Settings.',
    );
  }

  const text = await response.text();
  let payload: ProxyPayload | null = null;
  try {
    payload = JSON.parse(text) as ProxyPayload;
  } catch {
    payload = null;
  }

  if (!response.ok || !payload?.data || typeof payload.data.status !== 'number') {
    const message = payload?.error?.message || `The proxy responded with HTTP ${response.status}.`;
    const hint =
      response.status === 403
        ? 'The proxy only forwards to allowlisted hosts. Add the host to PROXY_ALLOWED_HOSTS in the backend .env.'
        : response.status === 422
          ? 'The proxy rejected the request payload. Check the method, URL and headers.'
          : 'Make sure the URL points to the /api/proxy endpoint of the bundled PHP backend.';
    throw new ProxyError(message, hint);
  }

  const data = payload.data;
  const body = data.bodyEncoding === 'base64' ? base64DecodeUtf8(data.body ?? '') : (data.body ?? '');
  return buildResponseRecord({
    status: data.status,
    statusText: data.statusText,
    headers: data.headers ?? [],
    body,
    bytesRead: typeof data.size === 'number' ? data.size : byteLength(body),
    contentLength: typeof data.size === 'number' ? data.size : null,
    truncated: Boolean(data.truncated),
    time: typeof data.time === 'number' ? data.time : 0,
    finalUrl: req.url,
    redirected: false,
    viaProxy: true,
  });
}

/* ------------------------------ Timeout & errors ------------------------------ */

interface ArmState {
  timedOut: boolean;
  externallyAborted: boolean;
}

function armTimeout(options: ExecuteOptions, extraMs: number) {
  const controller = new AbortController();
  const state: ArmState = { timedOut: false, externallyAborted: false };
  const onExternalAbort = () => {
    state.externallyAborted = true;
    controller.abort();
  };
  if (options.signal?.aborted) state.externallyAborted = true;
  options.signal?.addEventListener('abort', onExternalAbort, { once: true });
  const timer = setTimeout(() => {
    state.timedOut = true;
    controller.abort();
  }, Math.max(1000, options.settings.timeout + extraMs));
  const release = () => {
    clearTimeout(timer);
    options.signal?.removeEventListener('abort', onExternalAbort);
  };
  return { signal: controller.signal, release, state };
}

function toExchangeError(error: unknown, state: ArmState, settings: AppSettings): ExchangeError {
  if (state.externallyAborted) return { kind: 'cancelled', message: 'Request cancelled.' };
  if (state.timedOut) {
    return {
      kind: 'timeout',
      message: `Request timed out after ${formatDuration(settings.timeout)}.`,
      hint: 'Increase the timeout in Settings, or check whether the API is reachable.',
    };
  }
  if (error instanceof ProxyError) return { kind: 'proxy', message: error.message, hint: error.hint };
  if (error instanceof TypeError) {
    if (/header/i.test(error.message)) {
      return { kind: 'invalid-url', message: `Invalid header: ${error.message}` };
    }
    return { kind: 'network', message: 'Network or CORS error — the browser could not complete the request.', hint: CORS_HINT };
  }
  return { kind: 'unknown', message: error instanceof Error ? error.message : String(error) };
}

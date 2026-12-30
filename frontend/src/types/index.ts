/**
 * Shared TypeScript interfaces for the whole application.
 * Every persisted structure is defined here so storage, stores and UI agree on shape.
 */

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export const HTTP_METHODS: readonly HttpMethod[] = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] as const;

/* ---------- Key/Value rows (params, headers, form fields) ---------- */

export interface KeyValueRow {
  id: string;
  key: string;
  value: string;
  description: string;
  enabled: boolean;
}

/* ---------- Authorization ---------- */

export type AuthType = 'none' | 'bearer' | 'basic' | 'apikey';
export type ApiKeyLocation = 'header' | 'query';

export interface AuthConfig {
  type: AuthType;
  bearerToken: string;
  basicUsername: string;
  basicPassword: string;
  apiKeyKey: string;
  apiKeyValue: string;
  apiKeyIn: ApiKeyLocation;
  /** Opt-in: persist credentials together with the saved request. Defaults to false. */
  persist: boolean;
}

/* ---------- Body ---------- */

export type BodyType = 'none' | 'json' | 'text' | 'form';

export interface BodyConfig {
  type: BodyType;
  /** Raw body used for `json` and `text`. */
  raw: string;
  /** Rows used for `form` (application/x-www-form-urlencoded). */
  form: KeyValueRow[];
}

/* ---------- Request ---------- */

export interface RequestConfig {
  method: HttpMethod;
  url: string;
  params: KeyValueRow[];
  headers: KeyValueRow[];
  auth: AuthConfig;
  body: BodyConfig;
}

export function createEmptyAuth(): AuthConfig {
  return {
    type: 'none',
    bearerToken: '',
    basicUsername: '',
    basicPassword: '',
    apiKeyKey: '',
    apiKeyValue: '',
    apiKeyIn: 'header',
    persist: false,
  };
}

export function createEmptyBody(): BodyConfig {
  return { type: 'none', raw: '', form: [] };
}

export function createEmptyRequest(): RequestConfig {
  return {
    method: 'GET',
    url: '',
    params: [],
    headers: [],
    auth: createEmptyAuth(),
    body: createEmptyBody(),
  };
}

/* ---------- Collections & saved requests ---------- */

export interface Collection {
  id: string;
  name: string;
  description: string;
  createdAt: number;
}

export interface SavedRequest {
  id: string;
  collectionId: string;
  name: string;
  description: string;
  config: RequestConfig;
  createdAt: number;
  updatedAt: number;
}

/* ---------- Environments ---------- */

export interface EnvVariable {
  id: string;
  key: string;
  value: string;
  enabled: boolean;
  /** Secret values are masked in the UI and stripped from exports. */
  secret: boolean;
}

export interface Environment {
  id: string;
  name: string;
  variables: EnvVariable[];
  createdAt: number;
}

/* ---------- History ---------- */

export interface HistoryEntry {
  id: string;
  method: HttpMethod;
  url: string;
  status: number;
  statusText: string;
  /** Response time in milliseconds. */
  time: number;
  /** Response size in bytes, when known. */
  size: number | null;
  timestamp: number;
  ok: boolean;
  /** Human readable error message when the request did not complete. */
  error?: string;
  /** Sanitized request config (never contains credentials). */
  config: RequestConfig;
}

/* ---------- Settings ---------- */

export type ThemeMode = 'dark' | 'light' | 'system';

export interface AppSettings {
  theme: ThemeMode;
  /** Request timeout in milliseconds. Default 30 seconds. */
  timeout: number;
  followRedirects: boolean;
  /** Maximum response body size kept for display, in bytes. */
  maxResponseSize: number;
  /** Maximum number of history entries kept. */
  historyLimit: number;
  /** Route requests through a self-hosted proxy (see backend/). */
  proxyEnabled: boolean;
  proxyUrl: string;
}

/* ---------- Exchange (one request + its response) ---------- */

export interface HeaderPair {
  name: string;
  value: string;
}

export type ResponseKind = 'json' | 'html' | 'image' | 'text' | 'xml' | 'other';

export interface ResponseRecord {
  status: number;
  statusText: string;
  /** Response time in milliseconds. */
  time: number;
  size: number;
  sizeSource: 'measured' | 'content-length' | 'unknown';
  headers: HeaderPair[];
  body: string;
  truncated: boolean;
  contentType: string;
  kind: ResponseKind;
  json?: unknown;
  fromCache: boolean;
  redirected: boolean;
  finalUrl: string;
  viaProxy: boolean;
}

export type ExchangeErrorKind = 'timeout' | 'cancelled' | 'network' | 'cors' | 'invalid-url' | 'proxy' | 'unknown';

export interface ExchangeError {
  kind: ExchangeErrorKind;
  message: string;
  hint?: string;
}

export interface ExchangeRequest {
  method: HttpMethod;
  url: string;
  /** Headers actually sent (sensitive values masked for display). */
  headers: HeaderPair[];
  bodyPreview: string | null;
  bodySize: number;
  /** Header names the browser refuses to set (silently ignored by fetch). */
  ignoredHeaders: string[];
}

export interface ExchangeRecord {
  id: string;
  startedAt: number;
  request: ExchangeRequest;
  response?: ResponseRecord;
  error?: ExchangeError;
}

/* ---------- UI view state ---------- */

export type SidebarView = 'collections' | 'history' | 'saved' | 'environment' | 'settings' | 'tools';

export type RequestTab = 'params' | 'headers' | 'auth' | 'body';

export type ResponseTab = 'pretty' | 'raw' | 'preview' | 'headers';

export type ToolId =
  | 'uuid'
  | 'base64'
  | 'url'
  | 'jwt'
  | 'json-table'
  | 'timestamp'
  | 'formatter';

export type StatusClass = 'success' | 'redirect' | 'client-error' | 'server-error' | 'error' | 'pending';

export function classifyStatus(status: number | undefined, hasError?: boolean): StatusClass {
  if (hasError) return 'error';
  if (status === undefined) return 'pending';
  if (status >= 200 && status < 300) return 'success';
  if (status >= 300 && status < 400) return 'redirect';
  if (status >= 400 && status < 500) return 'client-error';
  if (status >= 500) return 'server-error';
  return 'pending';
}

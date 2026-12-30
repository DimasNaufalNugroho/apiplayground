import type {
  AuthConfig,
  AuthType,
  BodyConfig,
  BodyType,
  Collection,
  Environment,
  EnvVariable,
  HttpMethod,
  KeyValueRow,
  RequestConfig,
  SavedRequest,
} from '@/types';
import { HTTP_METHODS } from '@/types';
import { createVariable } from './env';
import { blankSensitiveHeaders, stripAuthSecrets } from './sensitive';

/**
 * Import / export with schema validation. Every imported file is validated
 * field by field before anything touches the stores; secrets are stripped on export.
 */

export const COLLECTION_FORMAT = 'api-playground.collection';
export const BACKUP_FORMAT = 'api-playground.backup';
export const TRANSFER_VERSION = 1;

/* ------------------------------- Helpers ------------------------------- */

type Issues = string[];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function str(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function bool(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function validateRows(value: unknown, path: string, issues: Issues): KeyValueRow[] {
  if (value === undefined) return [];
  if (!Array.isArray(value)) {
    issues.push(`${path} must be an array`);
    return [];
  }
  return value.map((item, index) => {
    if (!isRecord(item)) {
      issues.push(`${path}[${index}] must be an object`);
      return { id: `row_${index}`, key: '', value: '', description: '', enabled: true };
    }
    return {
      id: str(item.id, `row_${index}_${Math.random().toString(36).slice(2, 8)}`),
      key: str(item.key),
      value: str(item.value),
      description: str(item.description),
      enabled: bool(item.enabled, true),
    };
  });
}

const AUTH_TYPES: readonly AuthType[] = ['none', 'bearer', 'basic', 'apikey'];
const BODY_TYPES: readonly BodyType[] = ['none', 'json', 'text', 'form'];

function validateAuth(value: unknown, path: string, issues: Issues): AuthConfig {
  const base: AuthConfig = {
    type: 'none',
    bearerToken: '',
    basicUsername: '',
    basicPassword: '',
    apiKeyKey: '',
    apiKeyValue: '',
    apiKeyIn: 'header',
    persist: false,
  };
  if (value === undefined) return base;
  if (!isRecord(value)) {
    issues.push(`${path} must be an object`);
    return base;
  }
  const type = str(value.type, 'none') as AuthType;
  if (!AUTH_TYPES.includes(type)) issues.push(`${path}.type "${type}" is not supported`);
  return {
    type: AUTH_TYPES.includes(type) ? type : 'none',
    bearerToken: str(value.bearerToken),
    basicUsername: str(value.basicUsername),
    basicPassword: str(value.basicPassword),
    apiKeyKey: str(value.apiKeyKey),
    apiKeyValue: str(value.apiKeyValue),
    apiKeyIn: value.apiKeyIn === 'query' ? 'query' : 'header',
    persist: bool(value.persist, false),
  };
}

function validateBody(value: unknown, path: string, issues: Issues): BodyConfig {
  if (value === undefined) return { type: 'none', raw: '', form: [] };
  if (!isRecord(value)) {
    issues.push(`${path} must be an object`);
    return { type: 'none', raw: '', form: [] };
  }
  const type = str(value.type, 'none') as BodyType;
  if (!BODY_TYPES.includes(type)) issues.push(`${path}.type "${type}" is not supported`);
  return {
    type: BODY_TYPES.includes(type) ? type : 'none',
    raw: str(value.raw),
    form: validateRows(value.form, `${path}.form`, issues),
  };
}

export function validateRequestConfig(value: unknown, path: string, issues: Issues): RequestConfig | null {
  if (!isRecord(value)) {
    issues.push(`${path} must be an object`);
    return null;
  }
  const method = String(value.method ?? 'GET').toUpperCase() as HttpMethod;
  if (!HTTP_METHODS.includes(method)) issues.push(`${path}.method "${method}" is not supported`);
  if (typeof value.url !== 'string') issues.push(`${path}.url must be a string`);
  return {
    method: HTTP_METHODS.includes(method) ? method : 'GET',
    url: str(value.url),
    params: validateRows(value.params, `${path}.params`, issues),
    headers: validateRows(value.headers, `${path}.headers`, issues),
    auth: validateAuth(value.auth, `${path}.auth`, issues),
    body: validateBody(value.body, `${path}.body`, issues),
  };
}

function validateVariables(value: unknown, path: string, issues: Issues): EnvVariable[] {
  if (value === undefined) return [];
  if (!Array.isArray(value)) {
    issues.push(`${path} must be an array`);
    return [];
  }
  return value.map((item, index) => {
    if (!isRecord(item)) {
      issues.push(`${path}[${index}] must be an object`);
      return createVariable();
    }
    return {
      id: str(item.id, `var_${index}`),
      key: str(item.key),
      value: str(item.value),
      enabled: bool(item.enabled, true),
      secret: bool(item.secret, false),
    };
  });
}

/* ------------------------------ Collection ------------------------------ */

export interface CollectionExport {
  format: typeof COLLECTION_FORMAT;
  version: number;
  exportedAt: string;
  name: string;
  description: string;
  requests: Array<{ name: string; description: string; config: RequestConfig }>;
}

/** Builds the export document for a collection. Secrets are always removed: exported files are meant to be shared. */
export function exportCollection(collection: Collection, requests: SavedRequest[]): CollectionExport {
  return {
    format: COLLECTION_FORMAT,
    version: TRANSFER_VERSION,
    exportedAt: new Date().toISOString(),
    name: collection.name,
    description: collection.description,
    requests: requests.map((request) => ({
      name: request.name,
      description: request.description,
      config: sanitizeForExport(request.config),
    })),
  };
}

function sanitizeForExport(config: RequestConfig): RequestConfig {
  return { ...config, headers: blankSensitiveHeaders(config.headers), auth: stripAuthSecrets(config.auth) };
}

export type ImportResult<T> = { ok: true; data: T; warnings: string[] } | { ok: false; errors: string[] };

export function parseCollectionImport(raw: unknown): ImportResult<CollectionExport> {
  const issues: Issues = [];
  const warnings: string[] = [];
  if (!isRecord(raw)) return { ok: false, errors: ['The file must contain a JSON object.'] };
  if (raw.format !== COLLECTION_FORMAT) {
    issues.push(`Unknown format "${str(raw.format)}" — expected "${COLLECTION_FORMAT}".`);
  }
  if (!Array.isArray(raw.requests) || raw.requests.length === 0) {
    issues.push('The file must contain a non-empty "requests" array.');
  }
  const requests: CollectionExport['requests'] = [];
  (Array.isArray(raw.requests) ? raw.requests : []).forEach((item, index) => {
    if (!isRecord(item)) {
      issues.push(`requests[${index}] must be an object`);
      return;
    }
    const config = validateRequestConfig(item.config ?? item, `requests[${index}]`, issues);
    if (config) requests.push({ name: str(item.name, `Request ${index + 1}`), description: str(item.description), config });
  });

  if (issues.length > 0) return { ok: false, errors: issues };
  if (raw.version !== TRANSFER_VERSION) warnings.push(`File version ${String(raw.version)} may differ from the supported version ${TRANSFER_VERSION}.`);
  return {
    ok: true,
    data: {
      format: COLLECTION_FORMAT,
      version: TRANSFER_VERSION,
      exportedAt: str(raw.exportedAt, new Date().toISOString()),
      name: str(raw.name, 'Imported collection'),
      description: str(raw.description),
      requests,
    },
    warnings,
  };
}

/* -------------------------------- Backup -------------------------------- */

export interface BackupExport {
  format: typeof BACKUP_FORMAT;
  version: number;
  exportedAt: string;
  collections: Collection[];
  requests: SavedRequest[];
  environments: Environment[];
}

export function buildBackup(collections: Collection[], requests: SavedRequest[], environments: Environment[]): BackupExport {
  return {
    format: BACKUP_FORMAT,
    version: TRANSFER_VERSION,
    exportedAt: new Date().toISOString(),
    collections: collections.map((c) => ({ ...c })),
    requests: requests.map((r) => ({ ...r, config: sanitizeForExport(r.config) })),
    environments: environments.map((env) => ({
      ...env,
      variables: env.variables.map((v) => (v.secret ? { ...v, value: '' } : { ...v })),
    })),
  };
}

export function parseBackupImport(raw: unknown): ImportResult<BackupExport> {
  const issues: Issues = [];
  const warnings: string[] = [];
  if (!isRecord(raw)) return { ok: false, errors: ['The file must contain a JSON object.'] };
  if (raw.format !== BACKUP_FORMAT) issues.push(`Unknown format "${str(raw.format)}" — expected "${BACKUP_FORMAT}".`);

  const collections: Collection[] = [];
  (Array.isArray(raw.collections) ? raw.collections : []).forEach((item, index) => {
    if (!isRecord(item)) return issues.push(`collections[${index}] must be an object`);
    collections.push({
      id: str(item.id, `col_${index}_${Math.random().toString(36).slice(2, 8)}`),
      name: str(item.name, `Collection ${index + 1}`),
      description: str(item.description),
      createdAt: typeof item.createdAt === 'number' ? item.createdAt : Date.now(),
    });
  });

  const collectionIds = new Set(collections.map((c) => c.id));
  const requests: SavedRequest[] = [];
  (Array.isArray(raw.requests) ? raw.requests : []).forEach((item, index) => {
    if (!isRecord(item)) return issues.push(`requests[${index}] must be an object`);
    const config = validateRequestConfig(item.config, `requests[${index}].config`, issues);
    if (!config) return;
    const collectionId = str(item.collectionId);
    if (!collectionIds.has(collectionId)) return issues.push(`requests[${index}] references an unknown collection`);
    requests.push({
      id: str(item.id, `req_${index}_${Math.random().toString(36).slice(2, 8)}`),
      collectionId,
      name: str(item.name, `Request ${index + 1}`),
      description: str(item.description),
      config,
      createdAt: typeof item.createdAt === 'number' ? item.createdAt : Date.now(),
      updatedAt: typeof item.updatedAt === 'number' ? item.updatedAt : Date.now(),
    });
  });

  const environments: Environment[] = [];
  (Array.isArray(raw.environments) ? raw.environments : []).forEach((item, index) => {
    if (!isRecord(item)) return issues.push(`environments[${index}] must be an object`);
    environments.push({
      id: str(item.id, `env_${index}_${Math.random().toString(36).slice(2, 8)}`),
      name: str(item.name, `Environment ${index + 1}`),
      variables: validateVariables(item.variables, `environments[${index}].variables`, issues),
      createdAt: typeof item.createdAt === 'number' ? item.createdAt : Date.now(),
    });
  });

  if (collections.length === 0 && requests.length === 0 && environments.length === 0) {
    issues.push('The backup does not contain any collections, requests or environments.');
  }
  if (issues.length > 0) return { ok: false, errors: issues };
  if (raw.version !== TRANSFER_VERSION) warnings.push(`File version ${String(raw.version)} may differ from the supported version ${TRANSFER_VERSION}.`);
  return {
    ok: true,
    data: { format: BACKUP_FORMAT, version: TRANSFER_VERSION, exportedAt: str(raw.exportedAt, new Date().toISOString()), collections, requests, environments },
    warnings,
  };
}

/* -------------------------------- Downloads ------------------------------- */

export function downloadFile(content: string, fileName: string, type = 'application/json'): void {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function safeFileName(name: string, extension: string): string {
  const cleaned = name
    .trim()
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `${cleaned || 'export'}.${extension}`;
}

export async function readFileAsJson(file: File): Promise<unknown> {
  if (file.size > 10 * 1024 * 1024) throw new Error('File is larger than 10 MB.');
  const text = await file.text();
  try {
    return JSON.parse(text);
  } catch {
    throw new Error('The file is not valid JSON.');
  }
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fall through to the legacy path */
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    textarea.remove();
    return ok;
  } catch {
    return false;
  }
}

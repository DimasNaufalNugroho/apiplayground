import type { AuthConfig, RequestConfig } from '@/types';
import { createEmptyAuth } from '@/types';

/**
 * Credential handling policy.
 * - History never stores authorization secrets (tokens, passwords, API keys).
 * - Saved requests only keep secrets when the user explicitly opted in (`auth.persist`).
 */

const SENSITIVE_HEADER_PATTERN =
  /(authorization|token|secret|passw|api[-_]?key|cookie|session|credential|private[-_]?key|signature)/i;

export function isSensitiveHeader(name: string): boolean {
  return SENSITIVE_HEADER_PATTERN.test(name.trim());
}

export function maskSecret(value: string): string {
  if (!value) return '';
  if (value.length <= 8) return '••••••••';
  return `${value.slice(0, 4)}••••${value.slice(-3)}`;
}

export function isMaskedSecret(value: string): boolean {
  return /••••/.test(value);
}

/** Blank authorization fields but keep the chosen type so the UI can show "Bearer token (not saved)". */
export function stripAuthSecrets(auth: AuthConfig): AuthConfig {
  return {
    ...auth,
    bearerToken: '',
    basicUsername: '',
    basicPassword: '',
    apiKeyValue: '',
    persist: false,
  };
}

export function hasAuthSecrets(auth: AuthConfig): boolean {
  if (auth.type === 'bearer') return auth.bearerToken.trim() !== '';
  if (auth.type === 'basic') return auth.basicPassword !== '' || auth.basicUsername !== '';
  if (auth.type === 'apikey') return auth.apiKeyValue !== '';
  return false;
}

/** Headers with sensitive names are blanked so secrets never leak into history or storage. */
export function blankSensitiveHeaders<T extends { key: string; value: string }>(rows: T[]): T[] {
  return rows.map((row) => (isSensitiveHeader(row.key) ? { ...row, value: '' } : row));
}

/** Config stored with a saved request. Secrets are kept only when the user opted in. */
export function configForStorage(config: RequestConfig, persistAuth: boolean): RequestConfig {
  if (persistAuth) {
    return { ...config, auth: { ...config.auth, persist: true } };
  }
  return {
    ...config,
    headers: blankSensitiveHeaders(config.headers),
    auth: stripAuthSecrets(config.auth),
  };
}

/** Config stored in history: never keeps credentials. */
export function configForHistory(config: RequestConfig): RequestConfig {
  return {
    ...config,
    headers: blankSensitiveHeaders(config.headers),
    auth: { ...createEmptyAuth(), type: 'none' },
  };
}

/** Config loaded from a saved request that did not persist credentials: force `persist` off and keep blanks. */
export function configFromStorage(config: RequestConfig): RequestConfig {
  const auth = config.auth?.persist ? config.auth : stripAuthSecrets(config.auth ?? createEmptyAuth());
  return { ...config, auth };
}

export function isAuthConfigured(auth: AuthConfig): boolean {
  return auth.type !== 'none' && hasAuthSecrets(auth);
}

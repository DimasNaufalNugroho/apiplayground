/**
 * Application-wide constants. Edit these values to point the public links at
 * your own repository and contact address before deploying.
 */
export const APP_NAME = 'API Playground';
export const APP_TAGLINE = 'Test APIs. Debug Faster. Build Better.';
export const APP_VERSION = '1.0.0';

export const GITHUB_URL = 'https://github.com/your-username/api-playground';
export const CONTACT_EMAIL = 'hello@api-playground.dev';

/** Default proxy URL — the bundled PHP backend when run locally with `php -S 127.0.0.1:8080`. */
export const DEFAULT_PROXY_URL = 'http://127.0.0.1:8080/api/proxy';

/** Default request timeout in milliseconds (30 seconds). */
export const DEFAULT_TIMEOUT = 30_000;

export const DEFAULT_MAX_RESPONSE_SIZE = 5 * 1024 * 1024; // 5 MB
export const DEFAULT_HISTORY_LIMIT = 200;

export const STORAGE_KEYS = {
  settings: 'api-playground-settings',
  workspace: 'api-playground-workspace',
  library: 'api-playground-library',
} as const;

import { createRow } from '@/lib/ids';
import { createVariable } from '@/lib/env';
import type { AuthConfig, BodyConfig, Collection, Environment, RequestConfig, SavedRequest } from '@/types';
import { createEmptyRequest } from '@/types';

/**
 * First-launch content: example collections, requests and environments.
 * Everything points at public, CORS-enabled APIs (plus the bundled PHP backend for payments),
 * so the app is useful immediately.
 */

export const SANDBOX_ENVIRONMENT_NAME = 'Sandbox';

export function buildSeed(): { collections: Collection[]; requests: SavedRequest[]; environments: Environment[] } {
  const now = Date.now();
  const collections: Collection[] = [
    { id: 'col_auth', name: 'Authentication API', description: 'Login, token refresh and authenticated requests against dummyjson.com.', createdAt: now },
    { id: 'col_users', name: 'User Management API', description: 'CRUD operations for users — jsonplaceholder.typicode.com and dummyjson.com.', createdAt: now },
    { id: 'col_products', name: 'Product API', description: 'Product catalogue CRUD — fakestoreapi.com and dummyjson.com.', createdAt: now },
    { id: 'col_payments', name: 'Payment API', description: 'Runs on the bundled PHP backend. Start it with: php -S 127.0.0.1:8080 -t public public/index.php', createdAt: now },
    { id: 'col_testing', name: 'Testing API', description: 'Echo, delay, status-code and environment-variable playgrounds.', createdAt: now },
  ];

  const json = (raw: string) => ({ type: 'json' as const, raw, form: [] });
  const req = (collectionId: string, name: string, description: string, config: Omit<Partial<RequestConfig>, 'auth' | 'body'> & { auth?: Partial<AuthConfig>; body?: Partial<BodyConfig> }): SavedRequest => {
    const base = createEmptyRequest();
    return {
      id: `req_${collectionId}_${name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
      collectionId,
      name,
      description,
      config: { ...base, ...config, auth: { ...base.auth, ...(config.auth ?? {}) }, body: { ...base.body, ...(config.body ?? {}) } },
      createdAt: now,
      updatedAt: now,
    };
  };

  const requests: SavedRequest[] = [
    /* ------------------------- Authentication API ------------------------- */
    req('col_auth', 'Login', 'Returns an accessToken. Copy it into the Bearer Token field of "Get Current User".', {
      method: 'POST',
      url: 'https://dummyjson.com/auth/login',
      headers: [createRow({ key: 'Content-Type', value: 'application/json' })],
      body: json(JSON.stringify({ username: 'emilys', password: 'emilyspass', expiresInMins: 30 }, null, 2)),
    }),
    req('col_auth', 'Get Current User', 'Requires a Bearer token. Credentials are never saved with the request — paste the token from "Login".', {
      method: 'GET',
      url: 'https://dummyjson.com/auth/me',
      auth: { type: 'bearer', bearerToken: '' },
    }),
    req('col_auth', 'Refresh Token', 'Exchange a valid token for a new one.', {
      method: 'POST',
      url: 'https://dummyjson.com/auth/refresh',
      body: json('{\n  "expiresInMins": 30\n}'),
    }),
    req('col_auth', 'Basic Auth', 'httpbin echoes success only when the credentials are user / passwd.', {
      method: 'GET',
      url: 'https://httpbin.org/basic-auth/user/passwd',
      auth: { type: 'basic', basicUsername: 'user', basicPassword: 'passwd', persist: false },
    }),
    req('col_auth', 'API Key (header)', 'Sends X-API-Key as a request header — httpbin echoes it back.', {
      method: 'GET',
      url: 'https://httpbin.org/get',
      auth: { type: 'apikey', apiKeyKey: 'X-API-Key', apiKeyValue: 'demo-key-123' },
    }),

    /* ------------------------ User Management API ------------------------ */
    req('col_users', 'List Users', 'Returns 10 users.', { method: 'GET', url: 'https://jsonplaceholder.typicode.com/users' }),
    req('col_users', 'Get User', 'Fetch a single user by id.', { method: 'GET', url: 'https://jsonplaceholder.typicode.com/users/1' }),
    req('col_users', 'Create User', 'POST with a JSON body.', {
      method: 'POST',
      url: 'https://jsonplaceholder.typicode.com/users',
      body: json(JSON.stringify({ name: 'John Doe', username: 'johndoe', email: 'john.doe@example.com' }, null, 2)),
    }),
    req('col_users', 'Update User', 'Full replacement with PUT.', {
      method: 'PUT',
      url: 'https://jsonplaceholder.typicode.com/users/1',
      body: json(JSON.stringify({ id: 1, name: 'Jane Doe', username: 'janedoe', email: 'jane.doe@example.com' }, null, 2)),
    }),
    req('col_users', 'Patch User', 'Partial update with PATCH.', {
      method: 'PATCH',
      url: 'https://jsonplaceholder.typicode.com/users/1',
      body: json('{\n  "email": "jane.updated@example.com"\n}'),
    }),
    req('col_users', 'Delete User', 'Removes the user and returns an empty object.', { method: 'DELETE', url: 'https://jsonplaceholder.typicode.com/users/1' }),
    req('col_users', 'Search Users', 'Query parameters are edited in the Params tab and kept in sync with the URL.', {
      method: 'GET',
      url: 'https://dummyjson.com/users/search?q=Emily&limit=5',
      params: [
        createRow({ key: 'q', value: 'Emily', description: 'Search term' }),
        createRow({ key: 'limit', value: '5', description: 'Max results' }),
        createRow({ key: 'skip', value: '0', description: 'Offset', enabled: false }),
      ],
    }),

    /* ---------------------------- Product API ---------------------------- */
    req('col_products', 'List Products', 'All products from the fake store.', { method: 'GET', url: 'https://fakestoreapi.com/products' }),
    req('col_products', 'Get Product', 'Single product by id.', { method: 'GET', url: 'https://fakestoreapi.com/products/1' }),
    req('col_products', 'Create Product', 'POST with a JSON body.', {
      method: 'POST',
      url: 'https://fakestoreapi.com/products',
      body: json(JSON.stringify({ title: 'Mechanical Keyboard', price: 89.99, description: 'Hot-swappable switches', image: 'https://i.pravatar.cc', category: 'electronics' }, null, 2)),
    }),
    req('col_products', 'Update Product', 'PUT replaces the product.', {
      method: 'PUT',
      url: 'https://fakestoreapi.com/products/1',
      body: json('{\n  "price": 109.95\n}'),
    }),
    req('col_products', 'Delete Product', 'Deletes product 1.', { method: 'DELETE', url: 'https://fakestoreapi.com/products/1' }),
    req('col_products', 'Products with Fields', 'Select, limit and skip — the select parameter chooses which fields come back.', {
      method: 'GET',
      url: 'https://dummyjson.com/products?limit=5&skip=0&select=title,price',
    }),

    /* ---------------------------- Payment API ---------------------------- */
    req('col_payments', 'Payment Methods', 'List supported methods from the bundled PHP backend.', {
      method: 'GET',
      url: 'http://127.0.0.1:8080/api/payments/methods',
    }),
    req('col_payments', 'Create Payment', 'Amounts above 10,000,000 are declined. Requires the bundled backend to be running.', {
      method: 'POST',
      url: 'http://127.0.0.1:8080/api/payments',
      body: json(JSON.stringify({ amount: 149000, currency: 'IDR', method: 'card', reference: 'INV-2024-001' }, null, 2)),
    }),
    req('col_payments', 'List Payments', 'Payments created during this backend session.', {
      method: 'GET',
      url: 'http://127.0.0.1:8080/api/payments',
    }),

    /* ---------------------------- Testing API ---------------------------- */
    req('col_testing', 'Echo Request', 'httpbin echoes the request line, headers and query.', { method: 'GET', url: 'https://httpbin.org/get' }),
    req('col_testing', 'Post JSON', 'Echoes the JSON body you send.', {
      method: 'POST',
      url: 'https://httpbin.org/post',
      body: json('{\n  "hello": "world",\n  "items": [1, 2, 3],\n  "nested": { "ok": true }\n}'),
    }),
    req('col_testing', 'Form URL Encoded', 'Sends application/x-www-form-urlencoded from the form rows.', {
      method: 'POST',
      url: 'https://httpbin.org/post',
      body: { type: 'form', raw: '', form: [createRow({ key: 'username', value: 'playground' }), createRow({ key: 'password', value: 'secret123' })] },
    }),
    req('col_testing', 'Delayed Response', 'Waits 3 seconds — useful to test the timeout setting and the cancel button.', {
      method: 'GET',
      url: 'https://httpbin.org/delay/3',
    }),
    req('col_testing', 'Status 404', 'Shows how client errors are displayed.', { method: 'GET', url: 'https://httpbin.org/status/404' }),
    req('col_testing', 'XML Response', 'Response with application/xml content type.', { method: 'GET', url: 'https://httpbin.org/xml' }),
    req('col_testing', 'Environment Variables', 'Uses {{base_url}} — switch the active environment to "Sandbox" (Working) in the Environment tab.', {
      method: 'GET',
      url: '{{base_url}}/users/1',
    }),
    req('col_testing', 'GitHub User', 'Rich response headers (rate limit, cache) — note that browsers only expose headers the server allows via Access-Control-Expose-Headers.', {
      method: 'GET',
      url: 'https://api.github.com/users/octocat',
      headers: [createRow({ key: 'Accept', value: 'application/vnd.github+json' })],
    }),
  ];

  const environments: Environment[] = [
    {
      id: 'env_dev',
      name: 'Development',
      variables: [createVariable({ key: 'base_url', value: 'https://api.example.com' }), createVariable({ key: 'api_version', value: 'v1' })],
      createdAt: now,
    },
    {
      id: 'env_prod',
      name: 'Production',
      variables: [createVariable({ key: 'base_url', value: 'https://production.example.com' }), createVariable({ key: 'api_version', value: 'v2' })],
      createdAt: now,
    },
    {
      id: 'env_sandbox',
      name: SANDBOX_ENVIRONMENT_NAME,
      variables: [
        createVariable({ key: 'base_url', value: 'https://jsonplaceholder.typicode.com' }),
        createVariable({ key: 'api_version', value: 'v1' }),
        createVariable({ key: 'dummyjson', value: 'https://dummyjson.com' }),
        createVariable({ key: 'fakestore', value: 'https://fakestoreapi.com' }),
        createVariable({ key: 'backend_url', value: 'http://127.0.0.1:8080' }),
        createVariable({ key: 'token', value: '', secret: true }),
      ],
      createdAt: now,
    },
  ];

  return { collections, requests, environments };
}

/** The request shown on first launch. */
export function sampleRequest(): RequestConfig {
  return {
    ...createEmptyRequest(),
    url: 'https://jsonplaceholder.typicode.com/users/1',
    headers: [createRow({ key: 'Accept', value: 'application/json' })],
  };
}

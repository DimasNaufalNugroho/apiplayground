import { describe, expect, it } from 'vitest';
import { createEmptyAuth, createEmptyRequest, type RequestConfig } from '@/types';
import { createRow } from './ids';
import { buildRequest, isBrowserRestrictedHeader } from './request';
import { configForHistory, configForStorage, isSensitiveHeader, maskSecret } from './sensitive';

function config(partial: Partial<RequestConfig> = {}): RequestConfig {
  return { ...createEmptyRequest(), ...partial };
}

describe('isSensitiveHeader', () => {
  it('detects credential headers regardless of casing', () => {
    expect(isSensitiveHeader('Authorization')).toBe(true);
    expect(isSensitiveHeader('x-api-key')).toBe(true);
    expect(isSensitiveHeader('X-Auth-Token')).toBe(true);
    expect(isSensitiveHeader('Cookie')).toBe(true);
    expect(isSensitiveHeader('Accept')).toBe(false);
    expect(isSensitiveHeader('Content-Type')).toBe(false);
  });
});

describe('configForStorage', () => {
  const base = config({
    url: 'https://api.test',
    headers: [createRow({ key: 'X-Api-Key', value: 'secret' }), createRow({ key: 'Accept', value: 'application/json' })],
    auth: { ...createEmptyAuth(), type: 'bearer', bearerToken: 'tok-123456789' },
  });

  it('strips secrets when the user did not opt in', () => {
    const stored = configForStorage(base, false);
    expect(stored.auth.bearerToken).toBe('');
    expect(stored.auth.type).toBe('bearer');
    expect(stored.auth.persist).toBe(false);
    expect(stored.headers[0].value).toBe('');
    expect(stored.headers[1].value).toBe('application/json');
  });

  it('keeps secrets when the user opted in', () => {
    const stored = configForStorage(base, true);
    // (persistence is an explicit opt-in per request)
    expect(stored.auth.bearerToken).toBe('tok-123456789');
    expect(stored.auth.persist).toBe(true);
    expect(stored.headers[0].value).toBe('secret');
  });
});

describe('configForHistory', () => {
  it('never keeps credentials, even when persistence was enabled', () => {
    const stored = configForHistory({ ...configForStorage(config({ auth: { ...createEmptyAuth(), type: 'basic', basicPassword: 'pw' } }), true) });
    expect(stored.auth.type).toBe('none');
    expect(stored.auth.basicPassword).toBe('');
  });
});

describe('maskSecret', () => {
  it('masks short and long values', () => {
    expect(maskSecret('')).toBe('');
    expect(maskSecret('abc')).toBe('••••••••');
    expect(maskSecret('abcdefghijklmnop')).toBe('abcd••••nop');
  });
});

describe('buildRequest', () => {
  it('uses only enabled params and resolves variables', () => {
    const built = buildRequest(
      config({
        url: '{{base_url}}/users',
        params: [createRow({ key: 'limit', value: '5' }), createRow({ key: 'skip', value: '10', enabled: false }), createRow({ key: '', value: 'x' })],
      }),
      [{ key: 'base_url', value: 'https://api.example.com' }],
    );
    expect(built.url).toBe('https://api.example.com/users?limit=5');
    expect(built.unresolved).toEqual([]);
  });

  it('skips browser restricted headers and reports them', () => {
    expect(isBrowserRestrictedHeader('User-Agent')).toBe(true);
    expect(isBrowserRestrictedHeader('Sec-Fetch-Mode')).toBe(true);
    expect(isBrowserRestrictedHeader('X-Custom')).toBe(false);
    const built = buildRequest(
      config({ url: 'https://api.test', headers: [createRow({ key: 'User-Agent', value: 'curl' }), createRow({ key: 'X-Custom', value: 'yes' })] }),
      [],
    );
    expect(built.headers).toEqual([{ name: 'X-Custom', value: 'yes' }]);
    expect(built.ignoredHeaders).toEqual(['User-Agent']);
  });

  it('adds Bearer, Basic and API key headers', () => {
    const bearer = buildRequest(config({ url: 'https://api.test', auth: { ...createEmptyAuth(), type: 'bearer', bearerToken: 'tok' } }), []);
    expect(bearer.headers).toContainEqual({ name: 'Authorization', value: 'Bearer tok' });
    expect(bearer.displayHeaders).toContainEqual({ name: 'Authorization', value: maskSecret('Bearer tok') });

    const basic = buildRequest(config({ url: 'https://api.test', auth: { ...createEmptyAuth(), type: 'basic', basicUsername: 'u', basicPassword: 'p' } }), []);
    expect(basic.headers).toContainEqual({ name: 'Authorization', value: 'Basic dTpw' });

    const apiKey = buildRequest(config({ url: 'https://api.test', auth: { ...createEmptyAuth(), type: 'apikey', apiKeyKey: 'X-API-Key', apiKeyValue: 'k' } }), []);
    expect(apiKey.headers).toContainEqual({ name: 'X-API-Key', value: 'k' });

    const apiKeyQuery = buildRequest(config({ url: 'https://api.test/a?x=1', auth: { ...createEmptyAuth(), type: 'apikey', apiKeyKey: 'X-API-Key', apiKeyValue: 'k', apiKeyIn: 'query' } }), []);
    expect(apiKeyQuery.headers).toEqual([]);
    expect(apiKeyQuery.url).toBe('https://api.test/a?x=1&api_key=k');
  });

  it('sets content types for JSON, text and form bodies', () => {
    const json = buildRequest(config({ method: 'POST', url: 'https://api.test', body: { type: 'json', raw: '{"a":1}', form: [] } }), []);
    expect(json.body).toBe('{"a":1}');
    expect(json.headers).toContainEqual({ name: 'Content-Type', value: 'application/json' });

    const form = buildRequest(
      config({ method: 'POST', url: 'https://api.test', body: { type: 'form', raw: '', form: [createRow({ key: 'a', value: '1 2' })] } }),
      [],
    );
    expect(form.body).toBe('a=1%202');
    expect(form.headers).toContainEqual({ name: 'Content-Type', value: 'application/x-www-form-urlencoded' });

    const custom = buildRequest(
      config({
        method: 'POST',
        url: 'https://api.test',
        headers: [createRow({ key: 'content-type', value: 'application/merge-patch+json' })],
        body: { type: 'json', raw: '{}', form: [] },
      }),
      [],
    );
    expect(custom.headers).toContainEqual({ name: 'content-type', value: 'application/merge-patch+json' });
  });

  it('drops the body for GET and warns', () => {
    const built = buildRequest(config({ method: 'GET', url: 'https://api.test', body: { type: 'json', raw: '{"a":1}', form: [] } }), []);
    expect(built.body).toBeNull();
    expect(built.warnings[0]).toMatch(/cannot carry a body/);
  });

  it('resolves variables inside the body and headers', () => {
    const built = buildRequest(
      config({
        method: 'POST',
        url: 'https://api.test',
        headers: [createRow({ key: 'X-Tenant', value: '{{tenant}}' })],
        body: { type: 'json', raw: '{"id":"{{user_id}}"}', form: [] },
      }),
      [
        { key: 'tenant', value: 'acme' },
        { key: 'user_id', value: '42' },
      ],
    );
    expect(built.body).toBe('{"id":"42"}');
    expect(built.headers).toContainEqual({ name: 'X-Tenant', value: 'acme' });
  });

  it('collects unresolved variables', () => {
    const built = buildRequest(config({ url: '{{host}}/x', headers: [createRow({ key: 'X-A', value: '{{b}}' })] }), []);
    expect(built.unresolved.sort()).toEqual(['b', 'host']);
  });

  it('refuses unsafe schemes', () => {
    const built = buildRequest(config({ url: 'javascript:alert(1)' }), []);
    expect(built.fatal).toMatch(/Only http/);
  });

  it('keeps the last value for duplicate header names', () => {
    const built = buildRequest(
      config({ url: 'https://api.test', headers: [createRow({ key: 'X-A', value: '1' }), createRow({ key: 'x-a', value: '2' })] }),
      [],
    );
    expect(built.headers).toHaveLength(1);
    expect(built.headers[0].value).toBe('2');
  });
});

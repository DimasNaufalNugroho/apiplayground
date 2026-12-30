import { describe, expect, it } from 'vitest';
import {
  appendQueryParam,
  applyParamsToUrl,
  hasUnsafeScheme,
  isValidHttpUrl,
  parseQuery,
  splitUrl,
  stringifyQuery,
  suggestFileName,
  syncParamsFromUrl,
} from './url';

describe('splitUrl', () => {
  it('separates base, query and fragment', () => {
    expect(splitUrl('https://api.test/v1/users?page=2#top')).toEqual({ base: 'https://api.test/v1/users', query: 'page=2', fragment: 'top' });
  });
  it('handles URLs without query or fragment', () => {
    expect(splitUrl('https://api.test')).toEqual({ base: 'https://api.test', query: '', fragment: '' });
  });
  it('tolerates environment placeholders', () => {
    expect(splitUrl('{{base_url}}/users?x=1').base).toBe('{{base_url}}/users');
  });
});

describe('parseQuery / stringifyQuery', () => {
  it('parses pairs and decodes values', () => {
    expect(parseQuery('q=hello+world&limit=5&flag')).toEqual([
      { key: 'q', value: 'hello world' },
      { key: 'limit', value: '5' },
      { key: 'flag', value: '' },
    ]);
  });
  it('round-trips encoded characters', () => {
    const pairs = [{ key: 'q', value: 'José & María' }];
    expect(stringifyQuery(pairs)).toBe('q=Jos%C3%A9%20%26%20Mar%C3%ADa');
    expect(parseQuery(stringifyQuery(pairs))).toEqual(pairs);
  });
  it('does not encode placeholders', () => {
    expect(stringifyQuery([{ key: 'id', value: '{{user_id}}' }])).toBe('id={{user_id}}');
  });
  it('keeps malformed escapes untouched', () => {
    expect(parseQuery('bad=%E0%A4%A')[0].value).toBe('%E0%A4%A');
  });
});

describe('syncParamsFromUrl / applyParamsToUrl', () => {
  it('creates rows from the URL query', () => {
    const rows = syncParamsFromUrl('https://x.test?a=1&b=2', []);
    expect(rows.map((r) => [r.key, r.value, r.enabled])).toEqual([
      ['a', '1', true],
      ['b', '2', true],
    ]);
  });
  it('preserves enabled state and description for unchanged rows', () => {
    const rows = syncParamsFromUrl('https://x.test?a=1', []);
    rows[0].enabled = false;
    rows[0].description = 'keep me';
    const again = syncParamsFromUrl('https://x.test/a?a=1', rows);
    expect(again[0]).toBe(rows[0]);
    expect(again[0].enabled).toBe(false);
    expect(again[0].description).toBe('keep me');
  });
  it('clears rows when the query is removed', () => {
    expect(syncParamsFromUrl('https://x.test/path', [{ id: '1', key: 'a', value: '1', description: '', enabled: true }])).toEqual([]);
  });
  it('rewrites the URL from rows, keeping disabled rows visible', () => {
    const rows = [
      { id: '1', key: 'a', value: '1', description: '', enabled: true },
      { id: '2', key: 'b', value: '2', description: '', enabled: false },
    ];
    expect(applyParamsToUrl('https://x.test/old?z=9#frag', rows)).toBe('https://x.test/old?a=1&b=2#frag');
  });
});

describe('url validation', () => {
  it('accepts http and https', () => {
    expect(isValidHttpUrl('http://localhost:8080/api')).toBe(true);
    expect(isValidHttpUrl('https://api.test')).toBe(true);
  });
  it('rejects other schemes and garbage', () => {
    expect(isValidHttpUrl('javascript:alert(1)')).toBe(false);
    expect(isValidHttpUrl('ftp://x.test')).toBe(false);
    expect(isValidHttpUrl('not a url')).toBe(false);
    expect(isValidHttpUrl('{{base_url}}/x')).toBe(false);
  });
  it('flags unsafe schemes before resolution', () => {
    expect(hasUnsafeScheme('javascript:alert(1)')).toBe(true);
    expect(hasUnsafeScheme('data:text/html,x')).toBe(true);
    expect(hasUnsafeScheme('https://ok.test')).toBe(false);
    expect(hasUnsafeScheme('{{base_url}}/x')).toBe(false);
  });
});

describe('appendQueryParam / suggestFileName', () => {
  it('appends a parameter to an existing query', () => {
    expect(appendQueryParam('https://x.test/a?b=1#c', 'k', 'v v')).toBe('https://x.test/a?b=1&k=v%20v#c');
  });
  it('suggests file names', () => {
    expect(suggestFileName('https://x.test/api/users/1', 'json')).toBe('users_1.json');
    expect(suggestFileName('https://x.test/data.csv', 'json')).toBe('data.csv');
    expect(suggestFileName('https://x.test/', 'json')).toBe('x.test.json');
  });
});

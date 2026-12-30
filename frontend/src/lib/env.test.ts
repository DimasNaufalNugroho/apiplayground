import { describe, expect, it } from 'vitest';
import { base64EncodeUtf8, base64DecodeUtf8, looksLikeBase64, toBase64Url, uuidV4 } from './encoding';
import { resolveVariables, variablesOf, findVariableNames } from './env';
import type { Environment } from '@/types';

describe('base64 helpers', () => {
  it('round-trips UTF-8 text', () => {
    const text = 'Halo, dunia! 👋 — José';
    expect(base64DecodeUtf8(base64EncodeUtf8(text))).toBe(text);
  });
  it('matches known values', () => {
    expect(base64EncodeUtf8('user:pass')).toBe('dXNlcjpwYXNz');
    expect(base64DecodeUtf8('SGVsbG8=')).toBe('Hello');
  });
  it('accepts base64url and detects invalid input', () => {
    expect(looksLikeBase64('aGVsbG8')).toBe(true);
    expect(looksLikeBase64('not base64!!')).toBe(false);
    expect(toBase64Url('AB+/cd==')).toBe('AB-_cd');
  });
  it('generates version 4 UUIDs', () => {
    const id = uuidV4();
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(uuidV4()).not.toBe(id);
  });
});

describe('resolveVariables', () => {
  const vars = [
    { key: 'base_url', value: 'https://api.example.com' },
    { key: 'api_version', value: 'v1' },
  ];

  it('replaces known variables', () => {
    expect(resolveVariables('{{base_url}}/{{api_version}}/users', vars)).toEqual({ text: 'https://api.example.com/v1/users', unresolved: [] });
  });
  it('ignores whitespace inside braces', () => {
    expect(resolveVariables('{{ base_url }}/x', vars).text).toBe('https://api.example.com/x');
  });
  it('reports unresolved variables and leaves them intact', () => {
    const result = resolveVariables('{{base_url}}/{{missing}}', vars);
    expect(result.text).toBe('https://api.example.com/{{missing}}');
    expect(result.unresolved).toEqual(['missing']);
  });
  it('expands dynamic variables', () => {
    expect(resolveVariables('{{$isoTimestamp}}', []).text).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(resolveVariables('{{$timestamp}}', []).text).toMatch(/^\d{10}$/);
    expect(resolveVariables('{{$uuid}}', []).text).toMatch(/^[0-9a-f-]{36}$/);
  });
  it('returns text untouched when there are no placeholders', () => {
    expect(resolveVariables('plain text {{ not closed', vars)).toEqual({ text: 'plain text {{ not closed', unresolved: [] });
  });
});

describe('variablesOf / findVariableNames', () => {
  it('only includes enabled, named variables', () => {
    const env: Environment = {
      id: 'e',
      name: 'Test',
      createdAt: 0,
      variables: [
        { id: '1', key: 'a', value: '1', enabled: true, secret: false },
        { id: '2', key: 'b', value: '2', enabled: false, secret: false },
        { id: '3', key: '  ', value: '3', enabled: true, secret: false },
      ],
    };
    expect(variablesOf(env)).toEqual([{ key: 'a', value: '1' }]);
    expect(variablesOf(null)).toEqual([]);
  });
  it('lists every referenced name once', () => {
    expect(findVariableNames('{{a}} {{$uuid}} {{ a }}')).toEqual(['a', '$uuid']);
  });
});

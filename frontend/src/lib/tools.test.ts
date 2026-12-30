import { describe, expect, it } from 'vitest';
import { countNodes, formatJson, minifyJson, parseJson } from './json';
import { base64EncodeUtf8, toBase64Url } from './encoding';
import { detectKind, readBodyWithLimit } from './response';
import { decodeBase64, decodeJwt, encodeBase64, fromUnix, generateUuids, jsonToTable, urlDecode, urlEncode } from './tools';

describe('parseJson', () => {
  it('parses valid documents', () => {
    expect(parseJson('{"a":[1,2]}')).toEqual({ ok: true, data: { a: [1, 2] } });
  });
  it('reports line and column for errors', () => {
    const result = parseJson('{\n  "a": 1,\n  "b": ??\n}');
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.line).toBe(3);
      expect(result.column).toBe(8);
    }
  });
  it('computes line and column when the engine omits them', () => {
    const result = parseJson('{"a":1,}');
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.line).toBe(1);
      expect(result.column).toBe(8);
    }
  });
});

describe('formatJson / minifyJson / countNodes', () => {
  it('pretty prints and minifies', () => {
    expect(formatJson('{"a":1,"b":[true,null]}')).toBe('{\n  "a": 1,\n  "b": [\n    true,\n    null\n  ]\n}');
    expect(minifyJson(' { "a" : 1 } ')).toBe('{"a":1}');
    expect(formatJson('nope')).toBeNull();
  });
  it('counts nodes', () => {
    expect(countNodes({ a: 1, b: [1, 2, { c: 3 }] })).toBe(7);
    expect(countNodes('x')).toBe(1);
  });
});

describe('detectKind', () => {
  it('classifies by content type and content', () => {
    expect(detectKind('application/json; charset=utf-8', '{"a":1}').kind).toBe('json');
    expect(detectKind('application/json', 'broken').kind).toBe('other');
    expect(detectKind('text/html', '<p>hi</p>').kind).toBe('html');
    expect(detectKind('image/png', '').kind).toBe('image');
    expect(detectKind('application/xml', '<a/>').kind).toBe('xml');
    expect(detectKind('text/plain', '{"a":1}').kind).toBe('json');
    expect(detectKind('application/octet-stream', '').kind).toBe('other');
  });
});

describe('readBodyWithLimit', () => {
  it('reads small bodies completely', async () => {
    const response = new Response('hello');
    expect(await readBodyWithLimit(response, 100)).toEqual({ body: 'hello', truncated: false, bytesRead: 5 });
  });
  it('truncates bodies above the limit', async () => {
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode('0123456789'));
        controller.enqueue(new TextEncoder().encode('abcdefghij'));
        controller.close();
      },
    });
    const result = await readBodyWithLimit(new Response(stream), 12);
    expect(result.truncated).toBe(true);
    expect(result.body).toBe('0123456789ab');
    expect(result.bytesRead).toBe(20);
  });
  it('keeps images as base64', async () => {
    const response = new Response(new Uint8Array([1, 2, 3]), { headers: { 'content-type': 'image/png' } });
    const result = await readBodyWithLimit(response, 100);
    expect(result.body).toBe('AQID');
  });
});

describe('developer tools', () => {
  it('base64 round-trip and validation', () => {
    expect(decodeBase64(encodeBase64('Salam 🌍'))).toEqual({ ok: true, value: 'Salam 🌍' });
    expect(decodeBase64('@@@').ok).toBe(false);
  });
  it('url encoding modes', () => {
    expect(urlEncode('a b&c')).toBe('a%20b%26c');
    expect(urlEncode('a b&c', 'uri')).toBe('a%20b&c');
    expect(urlDecode('a%20b%26c')).toEqual({ ok: true, value: 'a b&c' });
    expect(urlDecode('%E0%A4%A').ok).toBe(false);
  });
  it('decodes a JWT without verifying it', () => {
    const token = `${toBase64Url(base64EncodeUtf8('{"alg":"HS256","typ":"JWT"}'))}.${toBase64Url(base64EncodeUtf8('{"sub":"123","exp":9999999999}'))}.sig`;
    const decoded = decodeJwt(token);
    expect(decoded.ok).toBe(true);
    expect(decoded.header).toEqual({ alg: 'HS256', typ: 'JWT' });
    expect(decoded.payload).toEqual({ sub: '123', exp: 9999999999 });
    expect(decoded.expired).toBe(false);
    expect(decoded.signature).toBe('sig');
    expect(decodeJwt('not-a-jwt').ok).toBe(false);
  });
  it('generates unique UUIDs within bounds', () => {
    const list = generateUuids(3);
    expect(list).toHaveLength(3);
    expect(new Set(list).size).toBe(3);
    expect(generateUuids(500)).toHaveLength(50);
  });
  it('converts JSON to tables', () => {
    const table = jsonToTable('[{"a":1,"b":"x"},{"a":2,"c":true}]');
    expect(table.ok).toBe(true);
    if (table.ok) {
      expect(table.data.columns).toEqual(['a', 'b', 'c']);
      expect(table.data.rows).toEqual([
        [1, 'x', null],
        [2, null, true],
      ]);
    }
    expect(jsonToTable('{').ok).toBe(false);
  });
  it('converts timestamps', () => {
    const info = fromUnix(1_700_000_000);
    expect(info.unixSeconds).toBe(1_700_000_000);
    expect(info.unixMillis).toBe(1_700_000_000_000);
    expect(info.iso).toBe('2023-11-14T22:13:20.000Z');
    expect(fromUnix(1_700_000_000_000).unixSeconds).toBe(1_700_000_000);
  });
});

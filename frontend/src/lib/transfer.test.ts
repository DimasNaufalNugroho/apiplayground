import { describe, expect, it } from 'vitest';
import type { Collection, SavedRequest } from '@/types';
import { createEmptyAuth, createEmptyRequest } from '@/types';
import { BACKUP_FORMAT, buildBackup, exportCollection, parseBackupImport, parseCollectionImport, safeFileName } from './transfer';

const collection: Collection = { id: 'c1', name: 'Users', description: 'User API', createdAt: 1 };
const request: SavedRequest = {
  id: 'r1',
  collectionId: 'c1',
  name: 'List',
  description: '',
  createdAt: 1,
  updatedAt: 1,
  config: {
    ...createEmptyRequest(),
    method: 'GET',
    url: 'https://api.test/users',
    headers: [{ id: 'h', key: 'X-Api-Key', value: 'top-secret', description: '', enabled: true }],
    auth: { ...createEmptyAuth(), type: 'bearer', bearerToken: 'top-secret-token', persist: true },
  },
};

describe('collection export / import', () => {
  it('exports without secrets', () => {
    const doc = exportCollection(collection, [request]);
    expect(doc.format).toBe('api-playground.collection');
    expect(doc.requests[0].config.auth.bearerToken).toBe('');
    expect(doc.requests[0].config.headers[0].value).toBe('');
    expect(JSON.stringify(doc)).not.toContain('top-secret');
  });

  it('accepts a valid file and normalises missing optional fields', () => {
    const result = parseCollectionImport({
      format: 'api-playground.collection',
      version: 1,
      name: 'Imported',
      requests: [{ name: 'Ping', config: { method: 'get', url: 'https://api.test/ping' } }],
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.requests[0].config.method).toBe('GET');
      expect(result.data.requests[0].config.params).toEqual([]);
      expect(result.data.requests[0].config.auth.type).toBe('none');
    }
  });

  it('rejects unknown formats, empty requests and bad methods', () => {
    expect(parseCollectionImport({ format: 'other', requests: [] }).ok).toBe(false);
    expect(parseCollectionImport({ format: 'api-playground.collection', requests: [] }).ok).toBe(false);
    const bad = parseCollectionImport({ format: 'api-playground.collection', requests: [{ config: { method: 'BREW', url: 5 } }] });
    expect(bad.ok).toBe(false);
    if (!bad.ok) {
      expect(bad.errors.join(' ')).toMatch(/BREW/);
      expect(bad.errors.join(' ')).toMatch(/url must be a string/);
    }
    expect(parseCollectionImport('nope').ok).toBe(false);
  });

  it('warns about a different version but still imports', () => {
    const result = parseCollectionImport({ format: 'api-playground.collection', version: 99, requests: [{ config: { method: 'GET', url: 'https://x.test' } }] });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.warnings[0]).toMatch(/version/);
  });
});

describe('backup export / import', () => {
  it('round-trips collections, requests and environments', () => {
    const backup = buildBackup([collection], [request], [{ id: 'e', name: 'Dev', createdAt: 1, variables: [{ id: 'v', key: 'token', value: 'secret', enabled: true, secret: true }] }]);
    expect(JSON.stringify(backup)).not.toContain('top-secret');
    expect(JSON.stringify(backup)).not.toContain('"value":"secret"');
    expect(backup.environments[0].variables[0].value).toBe('');
    const result = parseBackupImport(JSON.parse(JSON.stringify(backup)));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.collections).toHaveLength(1);
      expect(result.data.requests).toHaveLength(1);
      expect(result.data.environments).toHaveLength(1);
    }
  });
  it('rejects requests that point at unknown collections', () => {
    const result = parseBackupImport({ format: BACKUP_FORMAT, collections: [], requests: [{ collectionId: 'missing', config: { method: 'GET', url: 'https://x' } }], environments: [] });
    expect(result.ok).toBe(false);
  });
});

describe('safeFileName', () => {
  it('sanitises names', () => {
    expect(safeFileName('User Management API', 'json')).toBe('User-Management-API.json');
    expect(safeFileName('///', 'json')).toBe('export.json');
  });
});

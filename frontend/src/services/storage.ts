import { openDB, type IDBPDatabase } from 'idb';
import type { StateStorage } from 'zustand/middleware';
import { STORAGE_KEYS } from '@/config';

/**
 * IndexedDB-backed key/value storage for zustand `persist`.
 * Falls back to localStorage (and finally to memory) when IndexedDB is unavailable,
 * e.g. in some private-browsing or embedded contexts.
 */

const DB_NAME = 'api-playground';
const DB_VERSION = 1;
const STORE = 'keyval';

let dbPromise: Promise<IDBPDatabase> | null = null;

function getDb(): Promise<IDBPDatabase> {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
      },
    }).catch((error) => {
      dbPromise = null;
      throw error;
    });
  }
  return dbPromise;
}

const memoryFallback = new Map<string, string>();

export function createIdbStorage(): StateStorage {
  return {
    getItem: async (name: string): Promise<string | null> => {
      try {
        const db = await getDb();
        const value = await db.get(STORE, name);
        return typeof value === 'string' ? value : null;
      } catch {
        try {
          return localStorage.getItem(name) ?? memoryFallback.get(name) ?? null;
        } catch {
          return memoryFallback.get(name) ?? null;
        }
      }
    },
    setItem: async (name: string, value: string): Promise<void> => {
      try {
        const db = await getDb();
        await db.put(STORE, value, name);
      } catch {
        try {
          localStorage.setItem(name, value);
        } catch {
          memoryFallback.set(name, value);
        }
      }
    },
    removeItem: async (name: string): Promise<void> => {
      try {
        const db = await getDb();
        await db.delete(STORE, name);
      } catch {
        try {
          localStorage.removeItem(name);
        } catch {
          /* ignore */
        }
        memoryFallback.delete(name);
      }
    },
  };
}

/** Removes every trace of the application from the browser. */
export async function purgeAllLocalData(): Promise<void> {
  try {
    await (await getDb()).clear(STORE);
  } catch {
    /* ignore */
  }
  try {
    indexedDB.deleteDatabase(DB_NAME);
  } catch {
    /* ignore */
  }
  try {
    Object.values(STORAGE_KEYS).forEach((key) => localStorage.removeItem(key));
  } catch {
    /* ignore */
  }
  memoryFallback.clear();
}

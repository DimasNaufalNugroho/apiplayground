import { STORAGE_KEYS } from '@/config';
import { createVariable } from '@/lib/env';
import { uid } from '@/lib/ids';
import type { CollectionExport } from '@/lib/transfer';
import { createIdbStorage } from '@/services/storage';
import type {
  Collection,
  Environment,
  EnvVariable,
  HistoryEntry,
  RequestConfig,
  SavedRequest,
} from '@/types';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/**
 * Persistent library: collections, saved requests, environments and history.
 * Stored in IndexedDB. Secrets are never written here unless the user opted in
 * when saving a request (see `configForStorage` in lib/sensitive.ts).
 */

interface LibraryState {
  collections: Collection[];
  requests: SavedRequest[];
  environments: Environment[];
  history: HistoryEntry[];
  seeded: boolean;
  hasHydrated: boolean;

  /* Collections */
  addCollection: (name: string, description?: string) => Collection;
  renameCollection: (id: string, name: string, description?: string) => void;
  removeCollection: (id: string) => void;

  /* Requests */
  saveRequest: (input: { id?: string; collectionId: string; name: string; description?: string; config: RequestConfig }) => SavedRequest;
  renameRequest: (id: string, name: string, description?: string) => void;
  duplicateRequest: (id: string) => SavedRequest | null;
  removeRequest: (id: string) => void;
  moveRequest: (id: string, collectionId: string) => void;

  /* Environments */
  addEnvironment: (name: string, variables?: EnvVariable[]) => Environment;
  renameEnvironment: (id: string, name: string) => void;
  duplicateEnvironment: (id: string) => Environment | null;
  removeEnvironment: (id: string) => void;
  addVariable: (envId: string, partial?: Partial<EnvVariable>) => void;
  updateVariable: (envId: string, variableId: string, patch: Partial<EnvVariable>) => void;
  removeVariable: (envId: string, variableId: string) => void;

  /* History */
  addHistory: (entry: Omit<HistoryEntry, 'id'>, limit: number) => void;
  removeHistory: (id: string) => void;
  clearHistory: () => void;

  /* Bulk */
  importCollection: (data: CollectionExport) => Collection;
  mergeLibrary: (input: { collections: Collection[]; requests: SavedRequest[]; environments: Environment[] }) => { collections: number; requests: number; environments: number };
  applySeed: (seed: { collections: Collection[]; requests: SavedRequest[]; environments: Environment[] }) => void;
  clearAll: () => void;
  setHasHydrated: (value: boolean) => void;
}

export const useLibraryStore = create<LibraryState>()(
  persist(
    (set, get) => ({
      collections: [],
      requests: [],
      environments: [],
      history: [],
      seeded: false,
      hasHydrated: false,

      /* ----------------------------- Collections ----------------------------- */
      addCollection: (name, description = '') => {
        const collection: Collection = { id: uid('col'), name, description, createdAt: Date.now() };
        set((s) => ({ collections: [...s.collections, collection] }));
        return collection;
      },
      renameCollection: (id, name, description) =>
        set((s) => ({
          collections: s.collections.map((c) =>
            c.id === id ? { ...c, name, description: description ?? c.description } : c,
          ),
        })),
      removeCollection: (id) =>
        set((s) => ({
          collections: s.collections.filter((c) => c.id !== id),
          requests: s.requests.filter((r) => r.collectionId !== id),
        })),

      /* ------------------------------- Requests ------------------------------ */
      saveRequest: (input) => {
        const existing = input.id ? get().requests.find((r) => r.id === input.id) : undefined;
        if (existing) {
          const updated: SavedRequest = {
            ...existing,
            collectionId: input.collectionId,
            name: input.name,
            description: input.description ?? existing.description,
            config: input.config,
            updatedAt: Date.now(),
          };
          set((s) => ({ requests: s.requests.map((r) => (r.id === existing.id ? updated : r)) }));
          return updated;
        }
        const created: SavedRequest = {
          id: uid('req'),
          collectionId: input.collectionId,
          name: input.name,
          description: input.description ?? '',
          config: input.config,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        };
        set((s) => ({ requests: [...s.requests, created] }));
        return created;
      },
      renameRequest: (id, name, description) =>
        set((s) => ({
          requests: s.requests.map((r) =>
            r.id === id ? { ...r, name, description: description ?? r.description, updatedAt: Date.now() } : r,
          ),
        })),
      duplicateRequest: (id) => {
        const source = get().requests.find((r) => r.id === id);
        if (!source) return null;
        const copy: SavedRequest = {
          ...source,
          id: uid('req'),
          name: `${source.name} copy`,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        };
        set((s) => ({ requests: [...s.requests, copy] }));
        return copy;
      },
      removeRequest: (id) => set((s) => ({ requests: s.requests.filter((r) => r.id !== id) })),
      moveRequest: (id, collectionId) =>
        set((s) => ({
          requests: s.requests.map((r) => (r.id === id ? { ...r, collectionId, updatedAt: Date.now() } : r)),
        })),

      /* ----------------------------- Environments ---------------------------- */
      addEnvironment: (name, variables) => {
        const env: Environment = { id: uid('env'), name, variables: variables ?? [], createdAt: Date.now() };
        set((s) => ({ environments: [...s.environments, env] }));
        return env;
      },
      renameEnvironment: (id, name) =>
        set((s) => ({ environments: s.environments.map((e) => (e.id === id ? { ...e, name } : e)) })),
      duplicateEnvironment: (id) => {
        const source = get().environments.find((e) => e.id === id);
        if (!source) return null;
        const copy: Environment = {
          ...source,
          id: uid('env'),
          name: `${source.name} copy`,
          variables: source.variables.map((v) => ({ ...v, id: uid('var') })),
          createdAt: Date.now(),
        };
        set((s) => ({ environments: [...s.environments, copy] }));
        return copy;
      },
      removeEnvironment: (id) => set((s) => ({ environments: s.environments.filter((e) => e.id !== id) })),
      addVariable: (envId, partial) =>
        set((s) => ({
          environments: s.environments.map((e) =>
            e.id === envId ? { ...e, variables: [...e.variables, createVariable(partial)] } : e,
          ),
        })),
      updateVariable: (envId, variableId, patch) =>
        set((s) => ({
          environments: s.environments.map((e) =>
            e.id === envId
              ? { ...e, variables: e.variables.map((v) => (v.id === variableId ? { ...v, ...patch } : v)) }
              : e,
          ),
        })),
      removeVariable: (envId, variableId) =>
        set((s) => ({
          environments: s.environments.map((e) =>
            e.id === envId ? { ...e, variables: e.variables.filter((v) => v.id !== variableId) } : e,
          ),
        })),

      /* -------------------------------- History ------------------------------ */
      addHistory: (entry, limit) =>
        set((s) => {
          const next = [{ ...entry, id: uid('h') }, ...s.history];
          return { history: next.slice(0, Math.max(10, limit)) };
        }),
      removeHistory: (id) => set((s) => ({ history: s.history.filter((h) => h.id !== id) })),
      clearHistory: () => set({ history: [] }),

      /* --------------------------------- Bulk -------------------------------- */
      importCollection: (data) => {
        const collection = get().addCollection(data.name, data.description);
        const requests: SavedRequest[] = data.requests.map((r) => ({
          id: uid('req'),
          collectionId: collection.id,
          name: r.name,
          description: r.description,
          config: r.config,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        }));
        set((s) => ({ requests: [...s.requests, ...requests] }));
        return collection;
      },
      mergeLibrary: (input) => {
        const idMap = new Map<string, string>();
        const collections = input.collections.map((c) => {
          const id = uid('col');
          idMap.set(c.id, id);
          return { ...c, id };
        });
        const requests = input.requests.map((r) => ({
          ...r,
          id: uid('req'),
          collectionId: idMap.get(r.collectionId) ?? r.collectionId,
        }));
        const environments = input.environments.map((e) => ({
          ...e,
          id: uid('env'),
          variables: e.variables.map((v) => ({ ...v, id: uid('var') })),
        }));
        set((s) => ({
          collections: [...s.collections, ...collections],
          requests: [...s.requests, ...requests],
          environments: [...s.environments, ...environments],
        }));
        return { collections: collections.length, requests: requests.length, environments: environments.length };
      },
      applySeed: (seed) =>
        set((s) => ({
          collections: seed.collections,
          requests: seed.requests,
          environments: [...seed.environments, ...s.environments],
          seeded: true,
        })),
      clearAll: () => set({ collections: [], requests: [], environments: [], history: [], seeded: true }),
      setHasHydrated: (value) => set({ hasHydrated: value }),
    }),
    {
      name: STORAGE_KEYS.library,
      storage: createJSONStorage(() => createIdbStorage()),
      partialize: (state) => ({
        collections: state.collections,
        requests: state.requests,
        environments: state.environments,
        history: state.history,
        seeded: state.seeded,
      }),
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    },
  ),
);

/* ------------------------------ Selectors ------------------------------ */

export function requestsOf(state: Pick<LibraryState, 'requests'>, collectionId: string): SavedRequest[] {
  return state.requests.filter((r) => r.collectionId === collectionId);
}

export function collectionOf(state: Pick<LibraryState, 'collections'>, id: string | null): Collection | null {
  if (!id) return null;
  return state.collections.find((c) => c.id === id) ?? null;
}

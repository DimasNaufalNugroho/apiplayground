import { STORAGE_KEYS } from '@/config';
import { applyParamsToUrl, syncParamsFromUrl } from '@/lib/url';
import { configForStorage, configFromStorage } from '@/lib/sensitive';
import { createRow } from '@/lib/ids';
import type {
  AuthConfig,
  BodyConfig,
  KeyValueRow,
  RequestConfig,
  RequestTab,
  ResponseTab,
  SidebarView,
} from '@/types';
import { createEmptyRequest } from '@/types';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/**
 * The workspace is the request currently open in the builder. It is persisted to
 * localStorage so a page refresh never loses work. Credentials are stripped from
 * the persisted copy unless the user explicitly chose to save them.
 */

interface WorkspaceState {
  request: RequestConfig;
  activeRequestId: string | null;
  activeTab: RequestTab;
  responseTab: ResponseTab;
  sidebarView: SidebarView;
  activeEnvironmentId: string | null;
  /** Height of the response pane in pixels (desktop split). */
  responseHeight: number;
  sidebarCollapsed: boolean;
  mobileSidebarOpen: boolean;
  hasHydrated: boolean;

  setRequest: (patch: Partial<RequestConfig>) => void;
  setMethod: (method: RequestConfig['method']) => void;
  setUrl: (url: string) => void;
  setParams: (rows: KeyValueRow[]) => void;
  updateParam: (id: string, patch: Partial<KeyValueRow>) => void;
  addParam: (partial?: Partial<KeyValueRow>) => void;
  removeParam: (id: string) => void;
  setHeaders: (rows: KeyValueRow[]) => void;
  updateHeader: (id: string, patch: Partial<KeyValueRow>) => void;
  addHeader: (partial?: Partial<KeyValueRow>) => void;
  removeHeader: (id: string) => void;
  setAuth: (patch: Partial<AuthConfig>) => void;
  setBody: (patch: Partial<BodyConfig>) => void;
  loadRequest: (config: RequestConfig, requestId?: string | null) => void;
  clearRequest: () => void;
  setActiveTab: (tab: RequestTab) => void;
  setResponseTab: (tab: ResponseTab) => void;
  setSidebarView: (view: SidebarView) => void;
  setActiveEnvironment: (id: string | null) => void;
  setResponseHeight: (height: number) => void;
  toggleSidebarCollapsed: () => void;
  setMobileSidebarOpen: (open: boolean) => void;
  setHasHydrated: (value: boolean) => void;
}

const DEFAULT_RESPONSE_HEIGHT = 360;

export const useWorkspaceStore = create<WorkspaceState>()(
  persist(
    (set) => ({
      request: createEmptyRequest(),
      activeRequestId: null,
      activeTab: 'params',
      responseTab: 'pretty',
      sidebarView: 'collections',
      activeEnvironmentId: null,
      responseHeight: DEFAULT_RESPONSE_HEIGHT,
      sidebarCollapsed: false,
      mobileSidebarOpen: false,
      hasHydrated: false,

      setRequest: (patch) => set((s) => ({ request: { ...s.request, ...patch } })),
      setMethod: (method) => set((s) => ({ request: { ...s.request, method } })),
      setUrl: (url) =>
        set((s) => ({ request: { ...s.request, url, params: syncParamsFromUrl(url, s.request.params) } })),
      setParams: (rows) =>
        set((s) => ({ request: { ...s.request, params: rows, url: applyParamsToUrl(s.request.url, rows) } })),
      updateParam: (id, patch) =>
        set((s) => {
          const rows = s.request.params.map((r) => (r.id === id ? { ...r, ...patch } : r));
          return { request: { ...s.request, params: rows, url: applyParamsToUrl(s.request.url, rows) } };
        }),
      addParam: (partial) =>
        set((s) => {
          const rows = [...s.request.params, createRow(partial)];
          return { request: { ...s.request, params: rows, url: applyParamsToUrl(s.request.url, rows) } };
        }),
      removeParam: (id) =>
        set((s) => {
          const rows = s.request.params.filter((r) => r.id !== id);
          return { request: { ...s.request, params: rows, url: applyParamsToUrl(s.request.url, rows) } };
        }),

      setHeaders: (rows) => set((s) => ({ request: { ...s.request, headers: rows } })),
      updateHeader: (id, patch) =>
        set((s) => ({ request: { ...s.request, headers: s.request.headers.map((r) => (r.id === id ? { ...r, ...patch } : r)) } })),
      addHeader: (partial) =>
        set((s) => ({ request: { ...s.request, headers: [...s.request.headers, createRow(partial)] } })),
      removeHeader: (id) =>
        set((s) => ({ request: { ...s.request, headers: s.request.headers.filter((r) => r.id !== id) } })),

      setAuth: (patch) => set((s) => ({ request: { ...s.request, auth: { ...s.request.auth, ...patch } } })),
      setBody: (patch) => set((s) => ({ request: { ...s.request, body: { ...s.request.body, ...patch } } })),

      loadRequest: (config, requestId = null) =>
        set({
          request: { ...createEmptyRequest(), ...config, auth: configFromStorage(config).auth },
          activeRequestId: requestId,
        }),
      clearRequest: () => set({ request: createEmptyRequest(), activeRequestId: null, activeTab: 'params' }),

      setActiveTab: (tab) => set({ activeTab: tab }),
      setResponseTab: (tab) => set({ responseTab: tab }),
      setSidebarView: (view) => set({ sidebarView: view }),
      setActiveEnvironment: (id) => set({ activeEnvironmentId: id }),
      setResponseHeight: (height) => set({ responseHeight: Math.min(Math.max(160, height), window.innerHeight - 200) }),
      toggleSidebarCollapsed: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
      setMobileSidebarOpen: (open) => set({ mobileSidebarOpen: open }),
      setHasHydrated: (value) => set({ hasHydrated: value }),
    }),
    {
      name: STORAGE_KEYS.workspace,
      partialize: (state) => ({
        request: configForStorage(state.request, state.request.auth.persist),
        activeRequestId: state.activeRequestId,
        activeTab: state.activeTab,
        responseTab: state.responseTab,
        sidebarView: state.sidebarView,
        activeEnvironmentId: state.activeEnvironmentId,
        responseHeight: state.responseHeight,
        sidebarCollapsed: state.sidebarCollapsed,
      }),
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    },
  ),
);

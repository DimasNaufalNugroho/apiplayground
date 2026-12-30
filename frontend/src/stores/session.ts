import { executeRequest } from '@/lib/http';
import { variablesOf } from '@/lib/env';
import { configForHistory } from '@/lib/sensitive';
import type { ExchangeRecord } from '@/types';
import { create } from 'zustand';
import { useLibraryStore } from './library';
import { useSettingsStore } from './settings';
import { useWorkspaceStore } from './workspace';

/**
 * Ephemeral state for the current request/response exchange. Nothing here is persisted.
 */

interface SessionState {
  exchange: ExchangeRecord | null;
  sending: boolean;
  elapsedMs: number;
  send: () => Promise<ExchangeRecord>;
  cancel: () => void;
  clearExchange: () => void;
}

let controller: AbortController | null = null;
let timer: number | null = null;

export const useSessionStore = create<SessionState>((set, get) => ({
  exchange: null,
  sending: false,
  elapsedMs: 0,

  send: async () => {
    if (get().sending) {
      return (
        get().exchange ?? {
          id: 'busy',
          startedAt: Date.now(),
          request: { method: 'GET', url: '', headers: [], bodyPreview: null, bodySize: 0, ignoredHeaders: [] },
          error: { kind: 'cancelled', message: 'A request is already in progress.' },
        }
      );
    }
    const workspace = useWorkspaceStore.getState();
    const settings = useSettingsStore.getState();
    const library = useLibraryStore.getState();
    const environment = library.environments.find((e) => e.id === workspace.activeEnvironmentId) ?? null;
    const config = workspace.request;

    controller = new AbortController();
    const started = performance.now();
    set({ sending: true, elapsedMs: 0 });
    timer = window.setInterval(() => set({ elapsedMs: performance.now() - started }), 100);

    try {
      const record = await executeRequest(config, {
        settings,
        variables: variablesOf(environment),
        signal: controller.signal,
      });

      if (record.error?.kind !== 'cancelled') {
        library.addHistory(
          {
            method: config.method,
            url: config.url,
            status: record.response?.status ?? 0,
            statusText: record.response?.statusText ?? '',
            time: record.response?.time ?? performance.now() - started,
            size: record.response?.size ?? null,
            timestamp: record.startedAt,
            ok: !record.error,
            error: record.error?.message,
            config: configForHistory(config),
          },
          settings.historyLimit,
        );
      }

      set({ exchange: record, sending: false, elapsedMs: record.response?.time ?? performance.now() - started });
      return record;
    } finally {
      if (timer !== null) window.clearInterval(timer);
      timer = null;
      controller = null;
      set({ sending: false });
    }
  },

  cancel: () => {
    controller?.abort();
  },

  clearExchange: () => set({ exchange: null, elapsedMs: 0 }),
}));

import { DEFAULT_HISTORY_LIMIT, DEFAULT_MAX_RESPONSE_SIZE, DEFAULT_PROXY_URL, DEFAULT_TIMEOUT, STORAGE_KEYS } from '@/config';
import type { AppSettings, ThemeMode } from '@/types';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'dark',
  timeout: DEFAULT_TIMEOUT,
  followRedirects: true,
  maxResponseSize: DEFAULT_MAX_RESPONSE_SIZE,
  historyLimit: DEFAULT_HISTORY_LIMIT,
  proxyEnabled: false,
  proxyUrl: DEFAULT_PROXY_URL,
};

export const THEME_OPTIONS: Array<{ value: ThemeMode; label: string }> = [
  { value: 'dark', label: 'Dark' },
  { value: 'light', label: 'Light' },
  { value: 'system', label: 'System' },
];

export const TIMEOUT_OPTIONS = [5_000, 10_000, 30_000, 60_000, 120_000];

interface SettingsState extends AppSettings {
  hasHydrated: boolean;
  setSettings: (patch: Partial<AppSettings>) => void;
  resetSettings: () => void;
  setHasHydrated: (value: boolean) => void;
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      ...DEFAULT_SETTINGS,
      hasHydrated: false,
      setSettings: (patch) => set(patch),
      resetSettings: () => set({ ...DEFAULT_SETTINGS }),
      setHasHydrated: (value) => set({ hasHydrated: value }),
    }),
    {
      name: STORAGE_KEYS.settings,
      partialize: ({ hasHydrated: _h, setSettings: _s, resetSettings: _r, setHasHydrated: _sh, ...rest }) => rest,
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    },
  ),
);

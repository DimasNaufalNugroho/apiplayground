import { useState } from 'react';
import { CheckCircle2, Database, Download, FileUp, Monitor, Moon, Plug, RotateCcw, Sun, Trash2, XCircle } from 'lucide-react';
import { APP_VERSION, GITHUB_URL } from '@/config';
import type { ThemeMode } from '@/types';
import { THEME_OPTIONS, TIMEOUT_OPTIONS, useSettingsStore } from '@/stores/settings';
import { useLibraryStore } from '@/stores/library';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/ConfirmDialog';
import { Button } from '@/components/ui/Button';
import { Field, Input, Select } from '@/components/ui/Input';
import { Toggle } from '@/components/ui/Misc';
import { buildBackup, downloadFile, parseBackupImport, readFileAsJson, safeFileName } from '@/lib/transfer';
import { purgeAllLocalData } from '@/services/storage';
import { formatDuration } from '@/lib/format';

export function SettingsPanel() {
  const settings = useSettingsStore();
  const setSettings = useSettingsStore((s) => s.setSettings);
  const resetSettings = useSettingsStore((s) => s.resetSettings);
  const toast = useToast();
  const confirm = useConfirm();
  const [testing, setTesting] = useState(false);

  const exportBackup = () => {
    const library = useLibraryStore.getState();
    const backup = buildBackup(library.collections, library.requests, library.environments);
    downloadFile(JSON.stringify(backup, null, 2), safeFileName('api-playground-backup', 'json'));
    toast.success('Backup exported', `${backup.collections.length} collections, ${backup.requests.length} requests, ${backup.environments.length} environments. Secrets are excluded.`);
  };

  const importBackup = async (file: File) => {
    try {
      const raw = await readFileAsJson(file);
      const result = parseBackupImport(raw);
      if (!result.ok) {
        toast.error('Import failed', result.errors.slice(0, 3).join(' · '));
        return;
      }
      const counts = useLibraryStore.getState().mergeLibrary(result.data);
      toast.success('Backup imported', `${counts.collections} collections, ${counts.requests} requests, ${counts.environments} environments added.`);
    } catch (error) {
      toast.error('Import failed', error instanceof Error ? error.message : 'Could not read the file.');
    }
  };

  const testProxy = async () => {
    setTesting(true);
    const healthUrl = settings.proxyUrl.trim().replace(/\/api\/proxy\/?$/, '/api/health');
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const response = await fetch(healthUrl, { signal: controller.signal });
      clearTimeout(timer);
      if (response.ok) toast.success('Proxy reachable', `${healthUrl} responded with HTTP ${response.status}.`);
      else toast.error('Proxy responded with an error', `${healthUrl} → HTTP ${response.status}`);
    } catch {
      toast.error('Could not reach the proxy', `${healthUrl} is not reachable. Start the backend and check the proxy URL.`);
    } finally {
      setTesting(false);
    }
  };

  const clearAll = async () => {
    const ok = await confirm({
      title: 'Erase all local data?',
      message: 'Collections, saved requests, environments, history, settings and the current draft will be removed from this browser. Export a backup first if you want to keep anything.',
      confirmLabel: 'Erase everything',
      danger: true,
    });
    if (!ok) return;
    await purgeAllLocalData();
    useLibraryStore.getState().clearAll();
    resetSettings();
    toast.success('All local data erased', 'The sample collections will be restored on the next launch.');
    window.setTimeout(() => window.location.reload(), 600);
  };

  return (
    <div className="mx-auto h-full max-w-3xl overflow-y-auto p-4 sm:p-6">
      <h2 className="text-lg font-semibold text-fg">Settings</h2>
      <p className="text-sm text-fg-2">Preferences are stored in this browser only.</p>

      <Section title="Appearance" icon={<Monitor className="h-4 w-4" aria-hidden />}>
        <Field label="Theme">
          <div className="flex gap-1.5" role="radiogroup" aria-label="Theme">
            {THEME_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={settings.theme === option.value}
                onClick={() => setSettings({ theme: option.value as ThemeMode })}
                className={`flex h-9 items-center gap-2 rounded-md border px-3 text-sm capitalize transition-colors ${
                  settings.theme === option.value ? 'border-accent bg-accent-soft text-fg' : 'border-line bg-panel text-fg-2 hover:bg-surface'
                }`}
              >
                {option.value === 'dark' ? <Moon className="h-3.5 w-3.5" aria-hidden /> : option.value === 'light' ? <Sun className="h-3.5 w-3.5" aria-hidden /> : <Monitor className="h-3.5 w-3.5" aria-hidden />}
                {option.label}
              </button>
            ))}
          </div>
        </Field>
      </Section>

      <Section title="Requests" icon={<Plug className="h-4 w-4" aria-hidden />}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Request timeout" hint="Requests are cancelled after this duration. Default: 30 seconds.">
            <Select value={String(settings.timeout)} onChange={(event) => setSettings({ timeout: Number(event.target.value) })} options={TIMEOUT_OPTIONS.map((ms) => ({ value: String(ms), label: `${formatDuration(ms)}` }))} />
          </Field>
          <Field label="Max response size" hint="Bodies larger than this are truncated for display.">
            <Select
              value={String(settings.maxResponseSize)}
              onChange={(event) => setSettings({ maxResponseSize: Number(event.target.value) })}
              options={[1, 2, 5, 10, 20].map((mb) => ({ value: String(mb * 1024 * 1024), label: `${mb} MB` }))}
            />
          </Field>
          <Field label="History limit" hint="Older entries are dropped automatically.">
            <Input type="number" min={10} max={2000} value={settings.historyLimit} onChange={(event) => setSettings({ historyLimit: Math.min(2000, Math.max(10, Number(event.target.value) || 10)) })} />
          </Field>
          <div className="flex items-end">
            <label className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-md border border-line bg-panel px-3 py-2">
              <span>
                <span className="block text-sm text-fg">Follow redirects</span>
                <span className="block text-xs text-fg-3">When off, 3xx responses are shown as-is.</span>
              </span>
              <Toggle checked={settings.followRedirects} onChange={(v) => setSettings({ followRedirects: v })} label="Follow redirects" />
            </label>
          </div>
        </div>
      </Section>

      <Section title="CORS proxy" icon={<Plug className="h-4 w-4" aria-hidden />}>
        <label className="flex cursor-pointer items-start justify-between gap-3 rounded-md border border-line bg-panel px-3 py-2">
          <span>
            <span className="block text-sm text-fg">Route requests through a proxy</span>
            <span className="block text-xs text-fg-3">Use the bundled PHP backend to call APIs without CORS headers. The proxy forwards to allowlisted hosts only.</span>
          </span>
          <Toggle checked={settings.proxyEnabled} onChange={(v) => setSettings({ proxyEnabled: v })} label="Enable proxy" />
        </label>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <Input value={settings.proxyUrl} onChange={(event) => setSettings({ proxyUrl: event.target.value })} placeholder="http://127.0.0.1:8080/api/proxy" className="font-mono" aria-label="Proxy URL" />
          <Button variant="secondary" onClick={testProxy} loading={testing} className="shrink-0">
            Test connection
          </Button>
        </div>
        <p className="mt-2 text-xs text-fg-3">
          When enabled, requests — including Authorization headers — pass through the proxy server. Only use a proxy you control. Allowed hosts are configured with <code className="font-mono">PROXY_ALLOWED_HOSTS</code> in the backend <code className="font-mono">.env</code>.
        </p>
      </Section>

      <Section title="Data" icon={<Database className="h-4 w-4" aria-hidden />}>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" icon={<Download className="h-4 w-4" aria-hidden />} onClick={exportBackup}>
            Export backup
          </Button>
          <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-line bg-surface px-4 text-sm font-medium text-fg transition-colors hover:bg-surface-2">
            <FileUp className="h-4 w-4" aria-hidden />
            Import backup
            <input type="file" accept="application/json,.json" className="sr-only" onChange={(event) => { const file = event.target.files?.[0]; if (file) importBackup(file); event.target.value = ''; }} />
          </label>
          <Button variant="secondary" icon={<Trash2 className="h-4 w-4" aria-hidden />} onClick={async () => { if (await confirm({ title: 'Clear history?', message: 'All history entries will be removed.', confirmLabel: 'Clear history', danger: true })) { useLibraryStore.getState().clearHistory(); toast.success('History cleared'); } }}>
            Clear history
          </Button>
          <Button variant="secondary" icon={<RotateCcw className="h-4 w-4" aria-hidden />} onClick={() => { resetSettings(); toast.success('Settings reset to defaults'); }}>
            Reset settings
          </Button>
          <Button variant="outline" icon={<Trash2 className="h-4 w-4" aria-hidden />} onClick={clearAll} className="text-danger hover:bg-danger-soft">
            Erase all local data
          </Button>
        </div>
      </Section>

      <Section title="About" icon={<CheckCircle2 className="h-4 w-4" aria-hidden />}>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          <dt className="text-fg-3">Version</dt>
          <dd className="text-fg">{APP_VERSION}</dd>
          <dt className="text-fg-3">Storage</dt>
          <dd className="text-fg">IndexedDB (collections, requests, environments, history) · LocalStorage (settings, draft)</dd>
          <dt className="text-fg-3">Source</dt>
          <dd>
            <a href={GITHUB_URL} target="_blank" rel="noreferrer" className="text-accent hover:underline">
              {GITHUB_URL.replace(/^https?:\/\//, '')}
            </a>
          </dd>
        </dl>
      </Section>
      <div className="flex items-center gap-2 pb-4 text-xs text-fg-3">
        <XCircle className="h-3.5 w-3.5 opacity-0" aria-hidden />
        Credentials are never written to storage unless you explicitly opt in when saving a request.
      </div>
    </div>
  );
}

function Section({ title, icon, children }: { title: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="mt-6 rounded-lg border border-line bg-panel p-4">
      <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-fg">
        <span className="text-accent">{icon}</span>
        {title}
      </h3>
      {children}
    </section>
  );
}

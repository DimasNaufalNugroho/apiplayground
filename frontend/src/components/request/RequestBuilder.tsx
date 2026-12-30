import { ChevronDown, Clock, Eraser, Save, Send, Square, X } from 'lucide-react';
import type { FormEvent } from 'react';
import { HTTP_METHODS, type HttpMethod } from '@/types';
import { useLibraryStore } from '@/stores/library';
import { useSessionStore } from '@/stores/session';
import { useSettingsStore } from '@/stores/settings';
import { useWorkspaceStore } from '@/stores/workspace';
import { TIMEOUT_OPTIONS } from '@/stores/settings';
import { formatDuration } from '@/lib/format';
import { variablesOf } from '@/lib/env';
import { findVariableNames } from '@/lib/env';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Input';
import { Pill } from '@/components/ui/Badge';

const METHOD_SELECT_STYLES: Record<HttpMethod, string> = {
  GET: 'text-emerald-600 dark:text-emerald-400',
  POST: 'text-amber-600 dark:text-amber-400',
  PUT: 'text-sky-600 dark:text-sky-400',
  PATCH: 'text-violet-600 dark:text-violet-400',
  DELETE: 'text-red-600 dark:text-red-400',
};

export function RequestBuilder({
  onSave,
  onClear,
  sending,
}: {
  onSave: () => void;
  onClear: () => void;
  sending: boolean;
}) {
  const method = useWorkspaceStore((s) => s.request.method);
  const url = useWorkspaceStore((s) => s.request.url);
  const setMethod = useWorkspaceStore((s) => s.setMethod);
  const setUrl = useWorkspaceStore((s) => s.setUrl);
  const activeEnvironmentId = useWorkspaceStore((s) => s.activeEnvironmentId);
  const setActiveEnvironment = useWorkspaceStore((s) => s.setActiveEnvironment);
  const environments = useLibraryStore((s) => s.environments);
  const timeout = useSettingsStore((s) => s.timeout);
  const setSettings = useSettingsStore((s) => s.setSettings);
  const elapsedMs = useSessionStore((s) => s.elapsedMs);
  const cancel = useSessionStore((s) => s.cancel);

  const referenced = findVariableNames(url);
  const activeEnv = environments.find((e) => e.id === activeEnvironmentId) ?? null;
  const definedKeys = new Set(variablesOf(activeEnv).map((v) => v.key));
  const unresolvedInUrl = referenced.filter((name) => !definedKeys.has(name) && !name.startsWith('$'));

  const submit = (event: FormEvent) => {
    event.preventDefault();
    useSessionStore.getState().send();
  };

  return (
    <form onSubmit={submit} className="space-y-2">
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative shrink-0">
          <select
            value={method}
            onChange={(event) => setMethod(event.target.value as HttpMethod)}
            aria-label="HTTP method"
            className={`h-10 w-[104px] appearance-none rounded-lg border border-line bg-panel pl-3 pr-8 font-mono text-[13px] font-semibold uppercase tracking-wide focus:border-accent focus:outline-none ${METHOD_SELECT_STYLES[method]}`}
          >
            {HTTP_METHODS.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-3" aria-hidden />
        </div>

        <div className="relative min-w-0 flex-1">
          <input
            id="url-input"
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            placeholder="https://api.example.com/v1/resources — or {{base_url}}/{{api_version}}/resources"
            spellCheck={false}
            autoComplete="off"
            aria-label="Request URL"
            className="h-10 w-full rounded-lg border border-line bg-panel px-3 pr-9 font-mono text-[13px] text-fg placeholder:font-sans placeholder:text-fg-3 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
          />
          {url ? (
            <button
              type="button"
              onClick={() => setUrl('')}
              aria-label="Clear URL"
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-fg-3 hover:text-fg"
            >
              <X className="h-3.5 w-3.5" aria-hidden />
            </button>
          ) : null}
        </div>

        <div className="flex items-center gap-2">
          {sending ? (
            <Button type="button" variant="danger" onClick={cancel} icon={<Square className="h-4 w-4 fill-current" aria-hidden />} className="min-w-[112px]">
              Cancel
              <span className="ml-1 font-mono text-[11px] opacity-80 tabular-nums">{formatDuration(elapsedMs)}</span>
            </Button>
          ) : (
            <Button type="submit" variant="primary" icon={<Send className="h-4 w-4" aria-hidden />} className="min-w-[112px]" data-tip="Send request (Ctrl+Enter)" data-tip-pos="bottom">
              Send
            </Button>
          )}
          <Button type="button" variant="secondary" onClick={onSave} icon={<Save className="h-4 w-4" aria-hidden />} data-tip="Save request (Ctrl+S)" data-tip-pos="bottom">
            <span className="hidden sm:inline">Save</span>
          </Button>
          <Button type="button" variant="secondary" onClick={onClear} icon={<Eraser className="h-4 w-4" aria-hidden />} aria-label="Clear request" data-tip="Clear request" data-tip-pos="bottom" />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs text-fg-2">
        <label className="flex items-center gap-1.5">
          <Clock className="h-3.5 w-3.5 text-fg-3" aria-hidden />
          <span className="sr-only">Request timeout</span>
          <Select
            value={String(timeout)}
            onChange={(event) => setSettings({ timeout: Number(event.target.value) })}
            options={TIMEOUT_OPTIONS.map((ms) => ({ value: String(ms), label: `Timeout ${formatDuration(ms)}` }))}
            aria-label="Request timeout"
            className="h-7 w-auto py-0 text-xs"
          />
        </label>
        <div className="flex items-center gap-1.5">
          <span>Environment</span>
          <Select
            value={activeEnvironmentId ?? ''}
            onChange={(event) => setActiveEnvironment(event.target.value || null)}
            options={[{ value: '', label: 'None' }, ...environments.map((e) => ({ value: e.id, label: e.name }))]}
            aria-label="Active environment"
            className="h-7 w-auto py-0 text-xs"
          />
        </div>
        <span className="text-fg-3">·</span>
        <span>
          <kbd className="rounded border border-line bg-surface px-1.5 py-0.5 font-mono text-[10px] text-fg-2">Ctrl</kbd> +{' '}
          <kbd className="rounded border border-line bg-surface px-1.5 py-0.5 font-mono text-[10px] text-fg-2">Enter</kbd> to send
        </span>
        {unresolvedInUrl.length > 0 ? (
          <Pill className="border-warning/40 text-warning">
            Undefined: {unresolvedInUrl.map((n) => `{{${n}}}`).join(' ')}
          </Pill>
        ) : null}
      </div>
    </form>
  );
}

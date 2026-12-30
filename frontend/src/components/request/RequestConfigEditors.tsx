import { AlertTriangle, CheckCircle2, Info, Plus } from 'lucide-react';
import type { AuthType, BodyType } from '@/types';
import { useWorkspaceStore } from '@/stores/workspace';
import { KeyValueTable } from '@/components/ui/KeyValueTable';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { CodeEditor } from '@/components/ui/CodeEditor';
import { parseJson } from '@/lib/json';
import { createRow } from '@/lib/ids';
import { isBrowserRestrictedHeader } from '@/lib/request';
import { isAuthConfigured } from '@/lib/sensitive';

function Hint({ children, tone = 'info' }: { children: React.ReactNode; tone?: 'info' | 'warning' | 'success' }) {
  const styles = {
    info: 'border-line bg-surface text-fg-2',
    warning: 'border-warning/30 bg-warning-soft text-warning',
    success: 'border-success/30 bg-success-soft text-success',
  }[tone];
  const icon = { info: <Info className="h-3.5 w-3.5 shrink-0" aria-hidden />, warning: <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden />, success: <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden /> }[tone];
  return (
    <div className={`flex items-start gap-2 rounded-md border px-3 py-2 text-xs leading-relaxed ${styles}`}>
      {icon}
      <span>{children}</span>
    </div>
  );
}

/* --------------------------------- Params --------------------------------- */

export function ParamsEditor() {
  const params = useWorkspaceStore((s) => s.request.params);
  const setParams = useWorkspaceStore((s) => s.setParams);
  return (
    <div className="space-y-3">
      <Hint>Query parameters are kept in sync with the URL. Use <code className="font-mono text-fg">{'{{variable}}'}</code> to reference environment variables.</Hint>
      <KeyValueTable rows={params} onChange={setParams} keyPlaceholder="param" valuePlaceholder="value" addLabel="Add parameter" />
    </div>
  );
}

/* --------------------------------- Headers -------------------------------- */

const COMMON_HEADERS: Array<[string, string]> = [
  ['Accept', 'application/json'],
  ['Content-Type', 'application/json'],
  ['Cache-Control', 'no-cache'],
];

export function HeadersEditor() {
  const headers = useWorkspaceStore((s) => s.request.headers);
  const setHeaders = useWorkspaceStore((s) => s.setHeaders);
  const setRequest = useWorkspaceStore((s) => s.setRequest);
  const restricted = headers.filter((h) => h.enabled && isBrowserRestrictedHeader(h.key));

  const addCommon = (key: string, value: string) => {
    const exists = headers.some((h) => h.key.toLowerCase() === key.toLowerCase());
    if (exists) return;
    setHeaders([...headers, createRow({ key, value })]);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-xs text-fg-3">Quick add:</span>
        {COMMON_HEADERS.map(([key, value]) => (
          <button
            key={key}
            type="button"
            onClick={() => addCommon(key, value)}
            className="rounded-md border border-line bg-surface px-2 py-0.5 font-mono text-[11px] text-fg-2 transition-colors hover:border-accent hover:text-fg"
          >
            {key}
          </button>
        ))}
        <Button
          variant="ghost"
          size="xs"
          icon={<Plus className="h-3.5 w-3.5" aria-hidden />}
          onClick={() => setRequest({ headers: [...headers, createRow()] })}
          className="text-accent"
        >
          Custom header
        </Button>
      </div>
      <KeyValueTable rows={headers} onChange={setHeaders} keyPlaceholder="Header-Name" valuePlaceholder="value" addLabel="Add header" />
      {restricted.length > 0 ? (
        <Hint tone="warning">
          Browsers ignore these headers when set from JavaScript: <span className="font-mono">{restricted.map((h) => h.key).join(', ')}</span>. They will not be sent.
        </Hint>
      ) : null}
      <Hint>
        Sensitive headers (Authorization, tokens, API keys) are never stored in history and are only saved with a request if you explicitly opt in.
      </Hint>
    </div>
  );
}

/* ----------------------------- Authorization ----------------------------- */

const AUTH_OPTIONS: Array<{ value: AuthType; label: string; description: string }> = [
  { value: 'none', label: 'No Auth', description: 'Send the request without credentials.' },
  { value: 'bearer', label: 'Bearer Token', description: 'Adds "Authorization: Bearer <token>".' },
  { value: 'basic', label: 'Basic Auth', description: 'Adds a Base64 encoded "Authorization: Basic" header.' },
  { value: 'apikey', label: 'API Key', description: 'Sends a key/value pair in a header or query parameter.' },
];

export function AuthorizationEditor() {
  const auth = useWorkspaceStore((s) => s.request.auth);
  const setAuth = useWorkspaceStore((s) => s.setAuth);
  const activeRequestId = useWorkspaceStore((s) => s.activeRequestId);

  return (
    <div className="grid gap-4 lg:grid-cols-[240px_minmax(0,1fr)]">
      <div className="space-y-1.5" role="radiogroup" aria-label="Authorization type">
        {AUTH_OPTIONS.map((option) => {
          const active = auth.type === option.value;
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => setAuth({ type: option.value })}
              className={`w-full rounded-lg border px-3 py-2 text-left transition-colors ${
                active ? 'border-accent bg-accent-soft' : 'border-line bg-panel hover:bg-surface'
              }`}
            >
              <div className={`text-sm font-medium ${active ? 'text-fg' : 'text-fg-2'}`}>{option.label}</div>
              <div className="text-[11px] leading-snug text-fg-3">{option.description}</div>
            </button>
          );
        })}
      </div>

      <div className="space-y-3">
        {auth.type === 'none' ? (
          <Hint>This request will be sent without credentials.</Hint>
        ) : null}

        {auth.type === 'bearer' ? (
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-fg-2">Token</span>
            <Input
              type="password"
              value={auth.bearerToken}
              onChange={(event) => setAuth({ bearerToken: event.target.value })}
              placeholder="eyJhbGciOiJIUzI1NiIs…"
              autoComplete="off"
              spellCheck={false}
              className="font-mono"
            />
          </label>
        ) : null}

        {auth.type === 'basic' ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-fg-2">Username</span>
              <Input value={auth.basicUsername} onChange={(event) => setAuth({ basicUsername: event.target.value })} autoComplete="off" />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-fg-2">Password</span>
              <Input type="password" value={auth.basicPassword} onChange={(event) => setAuth({ basicPassword: event.target.value })} autoComplete="off" />
            </label>
          </div>
        ) : null}

        {auth.type === 'apikey' ? (
          <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-fg-2">Key</span>
              <Input value={auth.apiKeyKey} onChange={(event) => setAuth({ apiKeyKey: event.target.value })} placeholder="X-API-Key" autoComplete="off" className="font-mono" />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-fg-2">Value</span>
              <Input type="password" value={auth.apiKeyValue} onChange={(event) => setAuth({ apiKeyValue: event.target.value })} autoComplete="off" className="font-mono" />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-fg-2">Add to</span>
              <select
                value={auth.apiKeyIn}
                onChange={(event) => setAuth({ apiKeyIn: event.target.value as 'header' | 'query' })}
                className="h-9 w-full rounded-md border border-line bg-panel px-3 text-sm text-fg focus:border-accent focus:outline-none"
              >
                <option value="header">Header</option>
                <option value="query">Query</option>
              </select>
            </label>
          </div>
        ) : null}

        {auth.type !== 'none' ? (
          <>
            <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-line bg-surface p-3">
              <input
                type="checkbox"
                checked={auth.persist}
                onChange={(event) => setAuth({ persist: event.target.checked })}
                className="mt-0.5 h-4 w-4 cursor-pointer accent-[var(--accent)]"
              />
              <span>
                <span className="block text-sm font-medium text-fg">Save credentials with this request</span>
                <span className="block text-xs text-fg-2">
                  Off by default. When enabled, the token is stored in this browser (IndexedDB) and included when the collection is exported.
                </span>
              </span>
            </label>
            {activeRequestId && !auth.persist && !isAuthConfigured(auth) ? (
              <Hint tone="warning">This saved request uses {AUTH_OPTIONS.find((o) => o.value === auth.type)?.label} but its credentials were not stored. Enter them again before sending.</Hint>
            ) : null}
          </>
        ) : null}
      </div>
    </div>
  );
}

/* ---------------------------------- Body ---------------------------------- */

const BODY_OPTIONS: Array<{ value: BodyType; label: string }> = [
  { value: 'none', label: 'None' },
  { value: 'json', label: 'JSON' },
  { value: 'text', label: 'Text' },
  { value: 'form', label: 'Form URL Encoded' },
];

export function BodyEditor() {
  const body = useWorkspaceStore((s) => s.request.body);
  const setBody = useWorkspaceStore((s) => s.setBody);
  const method = useWorkspaceStore((s) => s.request.method);

  const parsed = body.type === 'json' && body.raw.trim() !== '' ? parseJson(body.raw) : null;
  const showBody = body.type !== 'none';

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-1" role="radiogroup" aria-label="Body type">
        {BODY_OPTIONS.map((option) => (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={body.type === option.value}
            onClick={() => setBody({ type: option.value })}
            className={`h-8 rounded-md px-3 text-[13px] font-medium transition-colors ${
              body.type === option.value ? 'bg-accent-soft text-accent' : 'text-fg-2 hover:bg-surface hover:text-fg'
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>

      {showBody && method === 'GET' ? (
        <Hint tone="warning">Browsers cannot send a body with a GET request. Switch to POST, PUT, PATCH or DELETE to send this body.</Hint>
      ) : null}

      {body.type === 'json' ? (
        <div className="space-y-2">
          <CodeEditor value={body.raw} onChange={(raw) => setBody({ raw })} language="json" placeholder='{ "name": "value" }' minHeight={180} ariaLabel="JSON request body" />
          <div className="flex flex-wrap items-center justify-between gap-2">
            {body.raw.trim() === '' ? (
              <span className="text-xs text-fg-3">Empty body</span>
            ) : parsed?.ok ? (
              <span className="flex items-center gap-1.5 text-xs text-success">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden /> Valid JSON
              </span>
            ) : parsed && !parsed.ok ? (
              <span className="flex items-start gap-1.5 text-xs text-danger">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                <span>
                  Invalid JSON: {parsed.message}
                  {parsed.line !== undefined ? (
                    <>
                      {' '}
                      (line {parsed.line}, column {parsed.column})
                    </>
                  ) : null}
                </span>
              </span>
            ) : null}
            <div className="flex gap-1">
              <Button
                variant="ghost"
                size="xs"
                disabled={!parsed?.ok}
                onClick={() => {
                  if (parsed?.ok) setBody({ raw: JSON.stringify(parsed.data, null, 2) });
                }}
              >
                Format
              </Button>
              <Button
                variant="ghost"
                size="xs"
                disabled={!parsed?.ok}
                onClick={() => {
                  if (parsed?.ok) setBody({ raw: JSON.stringify(parsed.data) });
                }}
              >
                Minify
              </Button>
              <Button variant="ghost" size="xs" onClick={() => setBody({ raw: '' })}>
                Clear
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {body.type === 'text' ? (
        <CodeEditor value={body.raw} onChange={(raw) => setBody({ raw })} language="text" placeholder="Raw request body (text/plain)" minHeight={180} ariaLabel="Text request body" />
      ) : null}

      {body.type === 'form' ? (
        <KeyValueTable
          rows={body.form}
          onChange={(form) => setBody({ form })}
          compact
          keyPlaceholder="field"
          valuePlaceholder="value"
          addLabel="Add field"
        />
      ) : null}
    </div>
  );
}

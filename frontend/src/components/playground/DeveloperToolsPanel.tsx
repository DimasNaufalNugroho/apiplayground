import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ArrowDownUp, Braces, CalendarClock, ClipboardList, Copy, Hash, KeyRound, Link2, RefreshCw, Sparkles, Table2, Trash2 } from 'lucide-react';
import type { ToolId } from '@/types';
import { useToast } from '@/components/ui/Toast';
import { Button } from '@/components/ui/Button';
import { Textarea } from '@/components/ui/Input';
import { Tabs, type TabItem } from '@/components/ui/Tabs';
import { CodeEditor } from '@/components/ui/CodeEditor';
import { copyToClipboard } from '@/lib/transfer';
import { decodeBase64, decodeJwt, encodeBase64, fromUnix, generateUuids, isUuid, jsonToTable, urlDecode, urlEncode, currentTimestamp, fromDateInput } from '@/lib/tools';
import { countNodes, describeJson, formatJson, minifyJson, parseJson } from '@/lib/json';
import { byteLength } from '@/lib/json';

export function DeveloperToolsPanel({ initial }: { initial?: ToolId }) {
  const tabs: Array<TabItem<ToolId>> = [
    { id: 'formatter', label: 'JSON Formatter', icon: <Braces className="h-3.5 w-3.5" aria-hidden /> },
    { id: 'uuid', label: 'UUID', icon: <Hash className="h-3.5 w-3.5" aria-hidden /> },
    { id: 'base64', label: 'Base64', icon: <Sparkles className="h-3.5 w-3.5" aria-hidden /> },
    { id: 'url', label: 'URL Encode', icon: <Link2 className="h-3.5 w-3.5" aria-hidden /> },
    { id: 'jwt', label: 'JWT Decoder', icon: <KeyRound className="h-3.5 w-3.5" aria-hidden /> },
    { id: 'json-table', label: 'JSON → Table', icon: <Table2 className="h-3.5 w-3.5" aria-hidden /> },
    { id: 'timestamp', label: 'Timestamp', icon: <CalendarClock className="h-3.5 w-3.5" aria-hidden /> },
  ];
  const [tool, setTool] = useState<ToolId>(initial ?? 'formatter');
  useEffect(() => {
    if (initial) setTool(initial);
  }, [initial]);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <Tabs items={tabs} value={tool} onChange={setTool} className="px-2" ariaLabel="Developer tools" />
      <div className="min-h-0 flex-1 overflow-auto p-4">
        <div className="mx-auto max-w-3xl">
          {tool === 'formatter' ? <JsonFormatter /> : null}
          {tool === 'uuid' ? <UuidTool /> : null}
          {tool === 'base64' ? <Base64Tool /> : null}
          {tool === 'url' ? <UrlTool /> : null}
          {tool === 'jwt' ? <JwtTool /> : null}
          {tool === 'json-table' ? <JsonTableTool /> : null}
          {tool === 'timestamp' ? <TimestampTool /> : null}
        </div>
      </div>
    </div>
  );
}

function ToolHeader({ title, description, actions }: { title: string; description: string; actions?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h3 className="text-base font-semibold text-fg">{title}</h3>
        <p className="text-sm text-fg-2">{description}</p>
      </div>
      <div className="flex flex-wrap gap-1.5">{actions}</div>
    </div>
  );
}

function useCopy() {
  const toast = useToast();
  return async (text: string, label = 'Copied to clipboard') => {
    const ok = await copyToClipboard(text);
    if (ok) toast.success(label);
    else toast.error('Copy failed', 'Clipboard access was blocked.');
  };
}

/* ------------------------------ JSON Formatter ------------------------------ */

const FORMATTER_SAMPLE = `{"id":1,"name":"Leanne Graham","email":"leanne@april.biz","tags":["admin","beta"],"address":{"street":"Kulas Light","city":"Gwenborough"},"active":true}`;

function JsonFormatter() {
  const [text, setText] = useState(FORMATTER_SAMPLE);
  const copy = useCopy();
  const parsed = useMemo(() => (text.trim() === '' ? null : parseJson(text)), [text]);
  const stats = useMemo(() => (parsed?.ok ? `${describeJson(parsed.data)} · ${countNodes(parsed.data)} nodes · ${byteLength(text)} bytes` : ''), [parsed, text]);

  return (
    <>
      <ToolHeader
        title="JSON Formatter & Validator"
        description="Paste JSON to validate, pretty-print or minify it. Errors show the exact line and column."
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={() => { const out = formatJson(text); if (out !== null) setText(out); }} disabled={!parsed?.ok}>Format</Button>
            <Button variant="secondary" size="sm" onClick={() => { const out = minifyJson(text); if (out !== null) setText(out); }} disabled={!parsed?.ok}>Minify</Button>
            <Button variant="secondary" size="sm" icon={<Copy className="h-3.5 w-3.5" aria-hidden />} onClick={() => copy(text)} disabled={!text}>Copy</Button>
            <Button variant="secondary" size="sm" icon={<Trash2 className="h-3.5 w-3.5" aria-hidden />} onClick={() => setText('')} disabled={!text}>Clear</Button>
            <Button variant="ghost" size="sm" icon={<Sparkles className="h-3.5 w-3.5" aria-hidden />} onClick={() => setText(FORMATTER_SAMPLE)} className="text-accent">Sample</Button>
          </>
        }
      />
      <CodeEditor value={text} onChange={setText} language="json" minHeight={360} ariaLabel="JSON formatter editor" />
      <div className={`mt-2 flex items-center justify-between gap-3 rounded-md border px-3 py-2 text-xs ${parsed === null ? 'border-line bg-surface text-fg-3' : parsed.ok ? 'border-success/30 bg-success-soft text-success' : 'border-danger/30 bg-danger-soft text-danger'}`}>
        <span className="flex items-center gap-1.5">
          {parsed === null ? 'Empty editor' : parsed.ok ? `✓ Valid JSON · ${stats}` : `✕ Invalid JSON: ${parsed.message}${parsed.line !== undefined ? ` (line ${parsed.line}, column ${parsed.column})` : ''}`}
        </span>
        {parsed && !parsed.ok && parsed.position !== undefined ? <span className="font-mono text-[11px] opacity-80">position {parsed.position}</span> : null}
      </div>
    </>
  );
}

/* ---------------------------------- UUID ---------------------------------- */

function UuidTool() {
  const [count, setCount] = useState(5);
  const [uuids, setUuids] = useState<string[]>(() => generateUuids(5));
  const copy = useCopy();
  return (
    <>
      <ToolHeader
        title="UUID Generator"
        description="Generate RFC 4122 version 4 (random) UUIDs using the browser's cryptographic random source."
        actions={
          <>
            <input type="number" min={1} max={50} value={count} onChange={(event) => setCount(Math.min(50, Math.max(1, Number(event.target.value) || 1)))} aria-label="Number of UUIDs" className="h-8 w-20 rounded-md border border-line bg-panel px-2 text-sm text-fg" />
            <Button variant="primary" size="sm" icon={<RefreshCw className="h-3.5 w-3.5" aria-hidden />} onClick={() => setUuids(generateUuids(count))}>
              Generate
            </Button>
            <Button variant="secondary" size="sm" icon={<Copy className="h-3.5 w-3.5" aria-hidden />} onClick={() => copy(uuids.join('\n'))} disabled={uuids.length === 0}>
              Copy all
            </Button>
            <Button variant="ghost" size="sm" icon={<Trash2 className="h-3.5 w-3.5" aria-hidden />} onClick={() => setUuids([])}>Clear</Button>
          </>
        }
      />
      {uuids.length === 0 ? (
        <p className="rounded-md border border-dashed border-line p-6 text-center text-sm text-fg-3">No UUIDs generated yet.</p>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-panel">
          {uuids.map((uuid) => (
            <li key={uuid} className="group flex items-center justify-between gap-3 px-3 py-2">
              <code className="font-mono text-[13px] text-fg">{uuid}</code>
              <Button variant="ghost" size="icon-sm" aria-label={`Copy ${uuid}`} onClick={() => copy(uuid, 'UUID copied')} className="opacity-0 group-hover:opacity-100 focus:opacity-100">
                <Copy className="h-3.5 w-3.5" aria-hidden />
              </Button>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-3 text-xs text-fg-3">Validation: {isUuid(uuids[0] ?? '') ? 'the generated values match the v4 pattern.' : 'generate a UUID to validate its format.'}</p>
    </>
  );
}

/* --------------------------------- Base64 --------------------------------- */

function Base64Tool() {
  const [mode, setMode] = useState<'encode' | 'decode'>('encode');
  const [input, setInput] = useState('Hello, API Playground! 👋');
  const copy = useCopy();
  const output = useMemo(() => {
    if (input === '') return { ok: true as const, value: '' };
    return mode === 'encode' ? { ok: true as const, value: encodeBase64(input) } : decodeBase64(input);
  }, [input, mode]);
  return (
    <>
      <ToolHeader
        title="Base64 Encode / Decode"
        description="UTF-8 safe conversion. Decoding accepts both standard Base64 and URL-safe Base64url."
        actions={
          <>
            <div className="flex rounded-md border border-line bg-surface p-0.5" role="radiogroup" aria-label="Mode">
              {(['encode', 'decode'] as const).map((m) => (
                <button key={m} type="button" role="radio" aria-checked={mode === m} onClick={() => setMode(m)} className={`h-7 rounded px-3 text-xs font-medium capitalize ${mode === m ? 'bg-panel text-fg shadow-sm' : 'text-fg-2'}`}>
                  {m}
                </button>
              ))}
            </div>
            <Button variant="secondary" size="sm" icon={<ArrowDownUp className="h-3.5 w-3.5" aria-hidden />} onClick={() => { if (output.ok) { setInput(output.value); setMode(mode === 'encode' ? 'decode' : 'encode'); } }} disabled={!output.ok || !output.value}>
              Use output as input
            </Button>
          </>
        }
      />
      <label className="block">
        <span className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-fg-2">{mode === 'encode' ? 'Text' : 'Base64'}</span>
        <Textarea value={input} onChange={(event) => setInput(event.target.value)} className="font-mono" placeholder={mode === 'encode' ? 'Text to encode' : 'SGVsbG8='} spellCheck={false} />
      </label>
      <div className="mt-3 flex items-center justify-between">
        <span className="text-xs font-medium uppercase tracking-wide text-fg-2">{mode === 'encode' ? 'Base64' : 'Decoded text'}</span>
        <Button variant="ghost" size="xs" icon={<Copy className="h-3.5 w-3.5" aria-hidden />} onClick={() => output.ok && copy(output.value)} disabled={!output.ok || !output.value}>
          Copy
        </Button>
      </div>
      {output.ok ? (
        <pre className="mt-1.5 min-h-[96px] overflow-auto rounded-md border border-line bg-panel-2 p-3 font-mono text-[13px] text-fg">{output.value || '(empty)'}</pre>
      ) : (
        <p className="mt-1.5 rounded-md border border-danger/30 bg-danger-soft px-3 py-2 text-xs text-danger">{output.error}</p>
      )}
    </>
  );
}

/* -------------------------------- URL encode ------------------------------- */

function UrlTool() {
  const [input, setInput] = useState('https://api.example.com/users?name=José García&city=New York');
  const [mode, setMode] = useState<'component' | 'uri' | 'decode'>('component');
  const copy = useCopy();
  const output = useMemo(() => {
    if (!input) return { ok: true as const, value: '' };
    if (mode === 'decode') return urlDecode(input);
    return { ok: true as const, value: urlEncode(input, mode) };
  }, [input, mode]);
  return (
    <>
      <ToolHeader
        title="URL Encode / Decode"
        description="Encode a component (encodeURIComponent) or a full URI (encodeURI), and decode percent-encoded text."
        actions={
          <div className="flex rounded-md border border-line bg-surface p-0.5" role="radiogroup" aria-label="Mode">
            {([
              ['component', 'Encode component'],
              ['uri', 'Encode URI'],
              ['decode', 'Decode'],
            ] as const).map(([value, label]) => (
              <button key={value} type="button" role="radio" aria-checked={mode === value} onClick={() => setMode(value)} className={`h-7 rounded px-3 text-xs font-medium ${mode === value ? 'bg-panel text-fg shadow-sm' : 'text-fg-2'}`}>
                {label}
              </button>
            ))}
          </div>
        }
      />
      <label className="block">
        <span className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-fg-2">Input</span>
        <Textarea value={input} onChange={(event) => setInput(event.target.value)} className="font-mono" placeholder="Text or URL" spellCheck={false} />
      </label>
      <div className="mt-3 flex items-center justify-between">
        <span className="text-xs font-medium uppercase tracking-wide text-fg-2">Result</span>
        <Button variant="ghost" size="xs" icon={<Copy className="h-3.5 w-3.5" aria-hidden />} onClick={() => output.ok && copy(output.value)} disabled={!output.ok || !output.value}>
          Copy
        </Button>
      </div>
      {output.ok ? (
        <pre className="mt-1.5 overflow-auto rounded-md border border-line bg-panel-2 p-3 font-mono text-[13px] text-fg">{output.value || '(empty)'}</pre>
      ) : (
        <p className="mt-1.5 rounded-md border border-danger/30 bg-danger-soft px-3 py-2 text-xs text-danger">{output.error}</p>
      )}
    </>
  );
}

/* ---------------------------------- JWT ----------------------------------- */

const JWT_SAMPLE = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyLCJleHAiOjE5MTYyMzkwMjJ9.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c';

function JwtTool() {
  const [token, setToken] = useState(JWT_SAMPLE);
  const copy = useCopy();
  const decoded = useMemo(() => (token.trim() ? decodeJwt(token) : null), [token]);
  return (
    <>
      <ToolHeader
        title="JWT Decoder"
        description="Inspect the header and payload of a JSON Web Token. The signature is shown but not verified — decoding never proves the token is trustworthy."
        actions={
          <Button variant="secondary" size="sm" onClick={() => setToken('')} disabled={!token}>
            Clear
          </Button>
        }
      />
      <Textarea value={token} onChange={(event) => setToken(event.target.value)} className="font-mono" placeholder="Paste a JWT (eyJ…)" spellCheck={false} />
      {decoded === null ? (
        <p className="mt-3 rounded-md border border-dashed border-line p-6 text-center text-sm text-fg-3">Paste a token above to decode it.</p>
      ) : !decoded.ok ? (
        <p className="mt-3 rounded-md border border-danger/30 bg-danger-soft px-3 py-2 text-xs text-danger">{decoded.error}</p>
      ) : (
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          <JsonBlock title="Header" json={decoded.headerJson ?? ''} onCopy={() => copy(decoded.headerJson ?? '')} />
          <JsonBlock title="Payload" json={decoded.payloadJson ?? ''} onCopy={() => copy(decoded.payloadJson ?? '')} />
          <div className="rounded-lg border border-line bg-panel p-3 md:col-span-2">
            <div className="mb-1 text-[11px] font-medium uppercase tracking-wide text-fg-3">Signature</div>
            <code className="break-all font-mono text-xs text-fg-2">{decoded.signature}</code>
            <div className="mt-3 grid gap-1 text-xs sm:grid-cols-3">
              <TimeClaim label="Issued (iat)" value={decoded.times?.iat} />
              <TimeClaim label="Not before (nbf)" value={decoded.times?.nbf} />
              <TimeClaim label="Expires (exp)" value={decoded.times?.exp} tone={decoded.expired ? 'danger' : decoded.expired === false ? 'success' : undefined} note={decoded.expired ? 'expired' : undefined} />
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function JsonBlock({ title, json, onCopy }: { title: string; json: string; onCopy: () => void }) {
  return (
    <div className="overflow-hidden rounded-lg border border-line bg-panel">
      <div className="flex items-center justify-between border-b border-line px-3 py-1.5">
        <span className="text-[11px] font-medium uppercase tracking-wide text-fg-3">{title}</span>
        <Button variant="ghost" size="icon-sm" aria-label={`Copy ${title}`} onClick={onCopy}>
          <Copy className="h-3.5 w-3.5" aria-hidden />
        </Button>
      </div>
      <pre className="max-h-64 overflow-auto p-3 font-mono text-[12.5px] leading-5 text-fg">{json}</pre>
    </div>
  );
}

function TimeClaim({ label, value, tone, note }: { label: string; value?: string; tone?: 'danger' | 'success'; note?: string }) {
  return (
    <div className="rounded-md bg-surface px-2.5 py-1.5">
      <div className="text-[11px] uppercase tracking-wide text-fg-3">{label}</div>
      <div className={`text-xs ${tone === 'danger' ? 'text-danger' : tone === 'success' ? 'text-success' : 'text-fg'}`}>{value ?? '—'}{note ? ` · ${note}` : ''}</div>
    </div>
  );
}

/* ------------------------------ JSON → table ------------------------------ */

function JsonTableTool() {
  const [text, setText] = useState(`[\n  { "id": 1, "name": "Keyboard", "price": 89.99, "inStock": true },\n  { "id": 2, "name": "Mouse", "price": 24.5, "inStock": false },\n  { "id": 3, "name": "Monitor", "price": 299, "inStock": true }\n]`);
  const copy = useCopy();
  const result = useMemo(() => (text.trim() ? jsonToTable(text) : null), [text]);
  const toCsv = () => {
    if (!result?.ok) return;
    const { columns, rows } = result.data;
    const escape = (v: unknown) => {
      const s = v === null ? '' : String(v);
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    copy([columns.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n'), 'CSV copied');
  };
  return (
    <>
      <ToolHeader
        title="JSON → Table"
        description="Convert an array of objects (or any JSON value) into a table you can copy as CSV."
        actions={
          <>
            <Button variant="secondary" size="sm" icon={<Copy className="h-3.5 w-3.5" aria-hidden />} onClick={toCsv} disabled={!result?.ok}>
              Copy as CSV
            </Button>
            <Button variant="ghost" size="sm" icon={<Trash2 className="h-3.5 w-3.5" aria-hidden />} onClick={() => setText('')} disabled={!text}>
              Clear
            </Button>
          </>
        }
      />
      <Textarea value={text} onChange={(event) => setText(event.target.value)} className="font-mono" placeholder='[{"id":1,"name":"…"}]' spellCheck={false} />
      {result === null ? null : !result.ok ? (
        <p className="mt-3 rounded-md border border-danger/30 bg-danger-soft px-3 py-2 text-xs text-danger">Invalid JSON: {result.error}</p>
      ) : (
        <div className="mt-3 overflow-auto rounded-lg border border-line bg-panel">
          <div className="border-b border-line px-3 py-1.5 text-[11px] font-medium uppercase tracking-wide text-fg-3">{result.data.description}</div>
          <table className="w-full text-left text-[12.5px]">
            <thead className="bg-surface text-[11px] uppercase tracking-wide text-fg-2">
              <tr>
                {result.data.columns.map((column) => (
                  <th key={column} className="px-3 py-2 font-medium">
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {result.data.rows.map((row, index) => (
                <tr key={index} className="hover:bg-surface/60">
                  {row.map((cell, cellIndex) => (
                    <td key={cellIndex} className={`px-3 py-1.5 align-top ${typeof cell === 'number' ? 'text-right tabular-nums' : ''} ${cell === null ? 'italic text-fg-3' : typeof cell === 'boolean' ? 'text-accent-2' : 'text-fg'}`}>
                      {cell === null ? 'null' : typeof cell === 'object' ? JSON.stringify(cell) : String(cell)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

/* -------------------------------- Timestamp -------------------------------- */

function TimestampTool() {
  const [now, setNow] = useState(() => currentTimestamp());
  const [unix, setUnix] = useState(String(Math.floor(Date.now() / 1000)));
  const [dateInput, setDateInput] = useState(() => new Date().toISOString().slice(0, 16));
  const copy = useCopy();
  useEffect(() => {
    const timer = window.setInterval(() => setNow(currentTimestamp()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const fromUnixResult = unix.trim() === '' || Number.isNaN(Number(unix)) ? null : fromUnix(Number(unix));
  const fromDateResult = fromDateInput(dateInput);

  const rows = (info: typeof now | null) =>
    info ? (
      <dl className="grid grid-cols-[auto_1fr_auto] items-center gap-x-3 gap-y-1.5 text-xs">
        {[
          ['Unix (seconds)', String(info.unixSeconds)],
          ['Unix (milliseconds)', String(info.unixMillis)],
          ['ISO 8601', info.iso],
          ['UTC', info.utc],
          ['Local', info.local],
          ['Relative', info.relative],
        ].map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-fg-3">{label}</dt>
            <dd className="font-mono text-fg">{value}</dd>
            <dd>
              <button type="button" onClick={() => copy(value, `${label} copied`)} aria-label={`Copy ${label}`} className="rounded p-1 text-fg-3 hover:bg-surface hover:text-fg">
                <Copy className="h-3 w-3" aria-hidden />
              </button>
            </dd>
          </div>
        ))}
      </dl>
    ) : (
      <p className="text-xs text-danger">Enter a valid Unix timestamp (seconds or milliseconds).</p>
    );

  return (
    <>
      <ToolHeader
        title="Timestamp Converter"
        description="Convert between Unix timestamps (seconds or milliseconds) and calendar dates."
        actions={
          <Button variant="secondary" size="sm" icon={<RefreshCw className="h-3.5 w-3.5" aria-hidden />} onClick={() => { setUnix(String(Math.floor(Date.now() / 1000))); setDateInput(new Date().toISOString().slice(0, 16)); }}>
            Use now
          </Button>
        }
      />
      <div className="grid gap-3 md:grid-cols-2">
        <div className="rounded-lg border border-line bg-panel p-3">
          <div className="mb-1 text-[11px] font-medium uppercase tracking-wide text-fg-3">Current time</div>
          <div className="font-mono text-2xl font-semibold tabular-nums text-fg">{now.unixSeconds}</div>
          <div className="text-xs text-fg-2">{now.local} · {now.weekday}</div>
        </div>
        <div className="rounded-lg border border-line bg-panel p-3">
          <div className="mb-1 text-[11px] font-medium uppercase tracking-wide text-fg-3">Current time (ms)</div>
          <div className="font-mono text-2xl font-semibold tabular-nums text-fg">{now.unixMillis}</div>
          <div className="text-xs text-fg-2">{now.iso}</div>
        </div>
        <div className="rounded-lg border border-line bg-panel p-3">
          <label className="mb-1 block text-[11px] font-medium uppercase tracking-wide text-fg-3" htmlFor="ts-unix">
            Unix timestamp → date
          </label>
          <input id="ts-unix" value={unix} onChange={(event) => setUnix(event.target.value)} inputMode="numeric" className="mb-2 h-8 w-full rounded-md border border-line bg-panel px-2 font-mono text-[13px] text-fg focus:border-accent focus:outline-none" placeholder="1700000000" />
          {rows(fromUnixResult)}
        </div>
        <div className="rounded-lg border border-line bg-panel p-3">
          <label className="mb-1 block text-[11px] font-medium uppercase tracking-wide text-fg-3" htmlFor="ts-date">
            Date → Unix timestamp
          </label>
          <input id="ts-date" type="datetime-local" value={dateInput} onChange={(event) => setDateInput(event.target.value)} className="mb-2 h-8 w-full rounded-md border border-line bg-panel px-2 font-mono text-[13px] text-fg focus:border-accent focus:outline-none" />
          {dateInput && !fromDateResult ? <p className="text-xs text-danger">Enter a valid date.</p> : rows(fromDateResult)}
        </div>
      </div>
      <div className="mt-3 flex items-center gap-2 text-xs text-fg-3">
        <ClipboardList className="h-3.5 w-3.5" aria-hidden />
        Seconds are detected automatically when the value is below 10¹²; otherwise it is treated as milliseconds.
      </div>
    </>
  );
}

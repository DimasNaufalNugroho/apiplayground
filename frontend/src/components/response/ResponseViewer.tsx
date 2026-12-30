import { useMemo, useState, type ReactNode } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Eye,
  FileDown,
  Info,
  Search,
  Terminal,
  UnfoldVertical,
  FoldVertical,
  WrapText,
  X,
} from 'lucide-react';
import type { ExchangeRecord, ResponseTab } from '@/types';
import { useSessionStore } from '@/stores/session';
import { useWorkspaceStore } from '@/stores/workspace';
import { useSettingsStore } from '@/stores/settings';
import { useToast } from '@/components/ui/Toast';
import { StatusBadge, StatusLabel, MethodBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState, Spinner } from '@/components/ui/Misc';
import { Tabs, type TabItem } from '@/components/ui/Tabs';
import { JsonTree, containerPaths, findMatches, type MatchInfo } from './JsonTree';
import { formatBytes, formatDuration } from '@/lib/format';
import { countNodes } from '@/lib/json';
import { copyToClipboard, downloadFile } from '@/lib/transfer';
import { suggestFileName } from '@/lib/url';
import { sampleRequest } from '@/services/seed';

const RESPONSE_TABS: Array<TabItem<ResponseTab>> = [
  { id: 'pretty', label: 'Pretty' },
  { id: 'raw', label: 'Raw' },
  { id: 'preview', label: 'Preview' },
  { id: 'headers', label: 'Headers' },
];

const SAMPLES: Array<{ label: string; url: string }> = [
  { label: 'JSONPlaceholder · users', url: 'https://jsonplaceholder.typicode.com/users/1' },
  { label: 'DummyJSON · products', url: 'https://dummyjson.com/products?limit=5' },
  { label: 'GitHub · octocat', url: 'https://api.github.com/users/octocat' },
  { label: 'httpbin · echo', url: 'https://httpbin.org/get' },
];

function extensionFor(record: ExchangeRecord): string {
  const type = record.response?.contentType.split(';')[0].trim() ?? '';
  if (type.includes('json')) return 'json';
  if (type.includes('html')) return 'html';
  if (type.includes('xml')) return 'xml';
  if (type.includes('css')) return 'css';
  if (type.includes('javascript')) return 'js';
  if (type.includes('csv')) return 'csv';
  if (type.startsWith('image/')) return type.split('/')[1] ?? 'bin';
  return 'txt';
}

export function ResponseViewer() {
  const exchange = useSessionStore((s) => s.exchange);
  const sending = useSessionStore((s) => s.sending);
  const elapsedMs = useSessionStore((s) => s.elapsedMs);
  const tab = useWorkspaceStore((s) => s.responseTab);
  const setResponseTab = useWorkspaceStore((s) => s.setResponseTab);
  const loadRequest = useWorkspaceStore((s) => s.loadRequest);
  const [search, setSearch] = useState('');
  const [currentMatch, setCurrentMatch] = useState(0);
  const [wrap, setWrap] = useState(true);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const toast = useToast();

  const response = exchange?.response;
  const isJson = response?.kind === 'json' && response.json !== undefined;
  const matchInfo = useMemo<MatchInfo>(() => (isJson ? findMatches(response!.json, search) : { matches: new Set(), ancestors: new Set(), count: 0 }), [isJson, response, search]);
  const nodeCount = useMemo(() => (isJson ? countNodes(response!.json) : 0), [isJson, response]);

  const toggle = (path: string) =>
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });

  const collapseAll = () => setCollapsed(new Set(containerPaths(response?.json, '')));
  const expandAll = () => setCollapsed(new Set());

  const copyResponse = async () => {
    if (!response) return;
    const ok = await copyToClipboard(response.body);
    if (ok) toast.success('Response copied to clipboard');
    else toast.error('Could not copy', 'Clipboard access was blocked by the browser.');
  };

  const downloadResponse = () => {
    if (!response) return;
    const name = suggestFileName(exchange?.request.url ?? 'response', extensionFor({ ...exchange!, response }));
    if (response.kind === 'image') {
      const binary = atob(response.body);
      const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
      const blob = new Blob([bytes], { type: response.contentType });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = name;
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      return;
    }
    downloadFile(response.body, name, response.contentType || 'text/plain');
  };

  const maxResponseSize = useSettingsStore((s) => s.maxResponseSize);

  const sendSample = async () => {
    loadRequest(sampleRequest());
    await useSessionStore.getState().send();
  };

  const truncationNotice =
    response?.truncated ? (
      <div className="flex items-start gap-2 border-b border-warning/30 bg-warning-soft px-4 py-2 text-xs text-warning">
        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
        <span>
          This response is larger than the display limit — only the first {formatBytes(maxResponseSize)} is shown. Increase the limit in Settings if you need more.
        </span>
      </div>
    ) : null;

  if (!exchange && !sending) {
    return (
      <div className="flex h-full flex-col">
        <ResponseTabs tab={tab} setTab={setResponseTab} />
        <div className="flex flex-1 items-center justify-center">
          <EmptyState
            icon={<Terminal className="h-5 w-5" aria-hidden />}
            title="No response yet"
            description="Send a request to inspect the status, headers, timing and body here. Try one of the public sample endpoints:"
            actions={
              <>
                {SAMPLES.map((sample) => (
                  <button
                    key={sample.url}
                    type="button"
                    onClick={() => loadRequest({ ...sampleRequest(), url: sample.url })}
                    className="rounded-md border border-line bg-surface px-2.5 py-1 text-xs text-fg-2 transition-colors hover:border-accent hover:text-fg"
                  >
                    {sample.label}
                  </button>
                ))}
                <Button variant="primary" size="sm" onClick={sendSample}>
                  Send sample request
                </Button>
              </>
            }
          />
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* ------------------------------ Toolbar ------------------------------ */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line px-3 py-2">
        {exchange ? (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <StatusBadge status={response?.status} error={Boolean(exchange.error)} />
            {exchange.error ? (
              <StatusLabel error />
            ) : (
              <>
                <StatusLabel status={response?.status} />
                <span className="text-fg-3">{response?.statusText}</span>
              </>
            )}
            <span className="text-fg-3">·</span>
            <span className="tabular-nums text-fg-2" data-tip="Time until the response finished downloading">
              <span className="text-fg-3">Time</span> {formatDuration(response?.time ?? 0)}
            </span>
            <span className="text-fg-3">·</span>
            <span className="tabular-nums text-fg-2" data-tip={response?.sizeSource === 'content-length' ? 'From the Content-Length header' : 'Measured bytes received'}>
              <span className="text-fg-3">Size</span> {formatBytes(response?.size ?? null)}
            </span>
            {response?.viaProxy ? (
              <>
                <span className="text-fg-3">·</span>
                <span className="rounded bg-accent-soft px-1.5 py-0.5 text-accent">via proxy</span>
              </>
            ) : null}
            {response?.redirected ? (
              <>
                <span className="text-fg-3">·</span>
                <span className="text-fg-2" data-tip={response.finalUrl}>
                  redirected
                </span>
              </>
            ) : null}
          </div>
        ) : (
          <span className="text-xs text-fg-3">Waiting for response…</span>
        )}

        <div className="ml-auto flex items-center gap-1">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-fg-3" aria-hidden />
            <input
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setCurrentMatch(0);
              }}
              placeholder="Search response"
              aria-label="Search response"
              className="h-7 w-44 rounded-md border border-line bg-panel pl-7 pr-7 text-xs text-fg placeholder:text-fg-3 focus:border-accent focus:outline-none sm:w-56"
            />
            {search ? (
              <>
                <span className="absolute right-7 top-1/2 -translate-y-1/2 text-[10px] tabular-nums text-fg-3">{matchInfo.count > 0 ? matchInfo.count : ''}</span>
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Clear search"
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-fg-3 hover:text-fg"
                >
                  <X className="h-3 w-3" aria-hidden />
                </button>
              </>
            ) : null}
          </div>
          {tab === 'raw' && search ? (
            <div className="flex items-center rounded-md border border-line">
              <button type="button" className="p-1 text-fg-2 hover:text-fg" aria-label="Previous match" onClick={() => scrollMatch(-1)}>
                <ChevronUp className="h-3.5 w-3.5" aria-hidden />
              </button>
              <button type="button" className="p-1 text-fg-2 hover:text-fg" aria-label="Next match" onClick={() => scrollMatch(1)}>
                <ChevronDown className="h-3.5 w-3.5" aria-hidden />
              </button>
            </div>
          ) : null}
          {tab === 'pretty' && isJson ? (
            <>
              <Button variant="ghost" size="icon-sm" onClick={collapseAll} aria-label="Collapse all" data-tip="Collapse all">
                <FoldVertical className="h-3.5 w-3.5" aria-hidden />
              </Button>
              <Button variant="ghost" size="icon-sm" onClick={expandAll} aria-label="Expand all" data-tip="Expand all">
                <UnfoldVertical className="h-3.5 w-3.5" aria-hidden />
              </Button>
            </>
          ) : null}
          {tab === 'raw' || (tab === 'pretty' && !isJson) ? (
            <Button variant="ghost" size="icon-sm" onClick={() => setWrap((w) => !w)} aria-label="Toggle line wrap" data-tip={wrap ? 'Disable line wrap' : 'Enable line wrap'} className={wrap ? 'text-accent' : ''}>
              <WrapText className="h-3.5 w-3.5" aria-hidden />
            </Button>
          ) : null}
          <Button variant="ghost" size="icon-sm" onClick={copyResponse} aria-label="Copy response" data-tip="Copy response" disabled={!response}>
            <Copy className="h-3.5 w-3.5" aria-hidden />
          </Button>
          <Button variant="ghost" size="icon-sm" onClick={downloadResponse} aria-label="Download response" data-tip="Download response" disabled={!response}>
            <Download className="h-3.5 w-3.5" aria-hidden />
          </Button>
        </div>
      </div>

      <ResponseTabs tab={tab} setTab={setResponseTab} />

      {/* ------------------------------- Body ------------------------------- */}
      <div className="relative min-h-0 flex-1 overflow-auto">
        {sending ? (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-canvas/70 backdrop-blur-[1px]">
            <div className="flex items-center gap-3 rounded-lg border border-line bg-panel px-4 py-3 text-sm text-fg-2 shadow-panel">
              <Spinner />
              <span>
                Waiting for response <span className="font-mono text-xs tabular-nums text-fg-3">{formatDuration(elapsedMs)}</span>
              </span>
            </div>
          </div>
        ) : null}

        {exchange?.error ? (
          <ErrorPanel exchange={exchange} onRetry={() => useSessionStore.getState().send()} />
        ) : exchange && response ? (
          <>
            {truncationNotice}
            <ResponseBody
              response={response}
              request={exchange.request}
              tab={tab}
              search={search}
              wrap={wrap}
              collapsed={collapsed}
              onToggle={toggle}
              matchInfo={matchInfo}
              useTree={nodeCount <= 3000}
            />
          </>
        ) : null}
      </div>
    </div>
  );

  function scrollMatch(direction: number) {
    const marks = Array.from(document.querySelectorAll<HTMLElement>('mark.resp-match'));
    if (marks.length === 0) return;
    const next = (currentMatch + direction + marks.length) % marks.length;
    setCurrentMatch(next);
    marks.forEach((m, i) => m.classList.toggle('is-current', i === next));
    marks[next]?.scrollIntoView({ block: 'center' });
  }
}

function ResponseTabs({ tab, setTab }: { tab: ResponseTab; setTab: (tab: ResponseTab) => void }) {
  return <Tabs items={RESPONSE_TABS} value={tab} onChange={setTab} className="px-2 [&>button]:h-8" ariaLabel="Response views" />;
}

function NotAvailable({ message, children }: { message: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-14 text-center">
      <Eye className="h-5 w-5 text-fg-3" aria-hidden />
      <p className="max-w-md text-sm text-fg-2">{message}</p>
      {children}
    </div>
  );
}

function HighlightedText({ text, search }: { text: string; search: string }) {
  if (!search) return <>{text}</>;
  const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const parts = text.split(new RegExp(`(${escaped})`, 'gi'));
  return (
    <>
      {parts.map((part, index) =>
        part.toLowerCase() === search.toLowerCase() ? (
          <mark key={index} className="resp-match">
            {part}
          </mark>
        ) : (
          <span key={index}>{part}</span>
        ),
      )}
    </>
  );
}

function ResponseBody(props: {
  response: NonNullable<ExchangeRecord['response']>;
  request: ExchangeRecord['request'];
  tab: ResponseTab;
  search: string;
  wrap: boolean;
  collapsed: Set<string>;
  onToggle: (path: string) => void;
  matchInfo: MatchInfo;
  useTree: boolean;
}) {
  const { response, request, tab, search, wrap, collapsed, onToggle, matchInfo, useTree } = props;
  const canHighlight = response.body.length <= 400_000;
  const preClass = `px-4 py-3 font-mono text-[12.5px] leading-6 text-fg ${wrap ? 'whitespace-pre-wrap break-all' : 'whitespace-pre'}`;

  switch (tab) {
    case 'pretty':
      if (response.kind === 'json' && response.json !== undefined) {
        return useTree ? (
          <JsonTree data={response.json} collapsed={collapsed} onToggle={onToggle} search={search} matchInfo={matchInfo} />
        ) : (
          <pre className={preClass}>
            <HighlightedText text={response.body} search={canHighlight ? search : ''} />
          </pre>
        );
      }
      if (response.kind === 'image') {
        return (
          <div className="flex items-center justify-center p-6">
            <img src={`data:${response.contentType || 'image/png'};base64,${response.body}`} alt="Response preview" className="max-h-[480px] max-w-full rounded-md border border-line" />
          </div>
        );
      }
      return (
        <pre className={preClass}>
          <HighlightedText text={response.body || '(empty body)'} search={canHighlight ? search : ''} />
        </pre>
      );

    case 'raw':
      return (
        <pre className={preClass}>
          <HighlightedText text={response.body || '(empty body)'} search={canHighlight ? search : ''} />
        </pre>
      );

    case 'preview':
      if (response.kind === 'html') {
        const doc = `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'"><style>html{background:#fff;color:#111}body{padding:0}</style></head><body>${response.body}</body></html>`;
        return <iframe title="HTML preview (sandboxed, scripts disabled)" sandbox="" srcDoc={doc} className="h-full min-h-[320px] w-full bg-white" />;
      }
      if (response.kind === 'image') {
        return (
          <div className="flex items-center justify-center p-6">
            <img src={`data:${response.contentType || 'image/png'};base64,${response.body}`} alt="Response preview" className="max-h-[480px] max-w-full rounded-md border border-line" />
          </div>
        );
      }
      if (response.kind === 'json') {
        return (
          <NotAvailable message="This response is JSON. Use the Pretty tab to browse it as a tree, or open the JSON → Table tool to view it as a table.">
            <Button
              variant="secondary"
              size="sm"
              icon={<FileDown className="h-3.5 w-3.5" aria-hidden />}
              onClick={() => useWorkspaceStore.getState().setSidebarView('tools')}
            >
              Open developer tools
            </Button>
          </NotAvailable>
        );
      }
      return <NotAvailable message={`Preview is only available for HTML and image responses. This response is ${response.contentType || 'plain text'}.`} />;

    case 'headers':
      return <HeadersPanel response={response} request={request} search={search} />;

    default:
      return null;
  }
}

function HeadersPanel({ response, request, search }: { response: NonNullable<ExchangeRecord['response']>; request: ExchangeRecord['request']; search: string }) {
  const needle = search.toLowerCase();
  const filter = (name: string, value: string) => !needle || name.toLowerCase().includes(needle) || value.toLowerCase().includes(needle);
  const responseHeaders = (response?.headers ?? []).filter((h) => filter(h.name, h.value));
  const requestHeaders = request.headers.filter((h) => filter(h.name, h.value));

  const table = (rows: Array<{ name: string; value: string }>, empty: string) => (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-[12.5px]">
        <thead className="text-[11px] uppercase tracking-wide text-fg-3">
          <tr>
            <th className="px-4 py-2 font-medium">Name</th>
            <th className="px-4 py-2 font-medium">Value</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.length === 0 ? (
            <tr>
              <td colSpan={2} className="px-4 py-6 text-center text-fg-3">
                {empty}
              </td>
            </tr>
          ) : (
            rows.map((h, index) => (
              <tr key={`${h.name}-${index}`} className="hover:bg-surface/60">
                <td className="px-4 py-1.5 align-top font-mono text-sky-700 dark:text-sky-300">
                  <HighlightedText text={h.name} search={search} />
                </td>
                <td className="break-all px-4 py-1.5 align-top font-mono text-fg-2">
                  <HighlightedText text={h.value} search={search} />
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );

  return (
    <div className="space-y-4 py-3">
      <section>
        <h4 className="px-4 pb-1 text-xs font-semibold uppercase tracking-wide text-fg-2">Response Headers</h4>
        {table(responseHeaders, response ? 'No response headers exposed to the browser.' : '')}
        <div className="mx-4 mt-2 flex items-start gap-2 rounded-md border border-line bg-surface px-3 py-2 text-xs text-fg-2">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent-2" aria-hidden />
          <span>
            Browsers only expose <a className="underline decoration-dotted" href="https://developer.mozilla.org/en-US/docs/Glossary/CORS-safelisted_response_header" target="_blank" rel="noreferrer">CORS-safelisted response headers</a> (Cache-Control, Content-Language, Content-Length, Content-Type, Expires, Last-Modified, Pragma). Other headers appear only when the server sends <code className="font-mono">Access-Control-Expose-Headers</code>. Requests sent through the proxy return every header.
          </span>
        </div>
      </section>

      <section>
        <h4 className="px-4 pb-1 text-xs font-semibold uppercase tracking-wide text-fg-2">Request Sent</h4>
        <div className="px-4 pb-2 font-mono text-xs text-fg-2">
          <MethodBadge method={request.method} /> <span className="ml-2 break-all">{request.url}</span>
        </div>
        {table(requestHeaders, 'No request headers.')}
        {request.ignoredHeaders.length > 0 ? (
          <p className="px-4 pt-2 text-xs text-warning">Ignored by the browser: {request.ignoredHeaders.join(', ')}</p>
        ) : null}
        {request.bodyPreview ? (
          <div className="mx-4 mt-3 overflow-hidden rounded-md border border-line">
            <div className="border-b border-line bg-surface px-3 py-1.5 text-[11px] font-medium uppercase tracking-wide text-fg-3">Request body · {formatBytes(request.bodySize)}</div>
            <pre className="max-h-56 overflow-auto px-3 py-2 font-mono text-[12px] leading-5 text-fg-2">{request.bodyPreview}</pre>
          </div>
        ) : null}
      </section>
    </div>
  );
}

function ErrorPanel({ exchange, onRetry }: { exchange: ExchangeRecord; onRetry: () => void }) {
  const error = exchange.error!;
  const titles: Record<string, string> = {
    timeout: 'Request timed out',
    cancelled: 'Request cancelled',
    network: 'Network or CORS error',
    cors: 'Network or CORS error',
    'invalid-url': 'Invalid request',
    proxy: 'Proxy error',
    unknown: 'Request failed',
  };
  return (
    <div className="mx-4 my-6 rounded-lg border border-danger/40 bg-danger-soft p-4">
      <div className="flex items-start gap-3">
        <AlertOctagon className="mt-0.5 h-5 w-5 shrink-0 text-danger" aria-hidden />
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-danger">{titles[error.kind] ?? titles.unknown}</h3>
          <p className="mt-1.5 flex items-center gap-2">
            <MethodBadge method={exchange.request.method} />
            <span className="break-all font-mono text-xs text-fg-2">{exchange.request.url}</span>
          </p>
          <p className="mt-2 text-sm text-fg">{error.message}</p>
          {error.hint ? <p className="mt-2 rounded-md bg-panel/60 p-3 text-xs leading-relaxed text-fg-2">{error.hint}</p> : null}
          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="primary" size="sm" onClick={onRetry}>
              Try again
            </Button>
            <Button variant="secondary" size="sm" onClick={() => useWorkspaceStore.getState().setSidebarView('settings')}>
              Open settings
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

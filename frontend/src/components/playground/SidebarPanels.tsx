import { useMemo, useState, type FormEvent } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Download,
  FileUp,
  FolderOpen,
  FolderPlus,
  History,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { Collection, HttpMethod, SavedRequest } from '@/types';
import { HTTP_METHODS } from '@/types';
import { useLibraryStore, requestsOf } from '@/stores/library';
import { useWorkspaceStore } from '@/stores/workspace';
import { useToast } from '@/components/ui/Toast';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Input';
import type { MenuItem } from '@/components/ui/Menu';
import { EmptyState, LoadingBlock } from '@/components/ui/Misc';
import { MethodBadge, StatusBadge } from '@/components/ui/Badge';
import { RowMenu } from '@/components/ui/Menu';
import { Modal } from '@/components/ui/Modal';
import { PromptDialog } from './Dialogs';
import { useRequestActions } from './useRequestActions';
import { downloadFile, exportCollection, parseCollectionImport, readFileAsJson, safeFileName } from '@/lib/transfer';
import { dayKey, formatBytes, formatDuration, formatTimeOnly, relativeDay } from '@/lib/format';

/* ------------------------------ Shared bits ------------------------------ */

export function RequestRow({ request, active, open, menuItems }: { request: SavedRequest; active: boolean; open: (r: SavedRequest) => void; menuItems: (r: SavedRequest) => MenuItem[] }) {
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => open(request)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          open(request);
        }
      }}
      className={`group flex w-full cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-left transition-colors ${
        active ? 'bg-accent-soft' : 'hover:bg-surface'
      }`}
    >
      <MethodBadge method={request.config.method} className="w-[52px] shrink-0" />
      <div className="min-w-0 flex-1">
        <div className={`truncate text-[13px] ${active ? 'font-medium text-accent' : 'text-fg'}`}>{request.name}</div>
        <div className="truncate font-mono text-[11px] text-fg-3">{request.config.url || 'no URL'}</div>
      </div>
      <RowMenu items={menuItems(request)} label={`Actions for ${request.name}`} />
    </div>
  );
}

function SearchInput({ value, onChange, placeholder }: { value: string; onChange: (value: string) => void; placeholder: string }) {
  return (
    <div className="relative">
      <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-fg-3" aria-hidden />
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="h-8 w-full rounded-md border border-line bg-panel pl-7 pr-7 text-xs text-fg placeholder:text-fg-3 focus:border-accent focus:outline-none"
      />
      {value ? (
        <button type="button" onClick={() => onChange('')} aria-label="Clear search" className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-1 text-fg-3 hover:text-fg">
          <X className="h-3 w-3" aria-hidden />
        </button>
      ) : null}
    </div>
  );
}

/* ------------------------------- Collections ------------------------------- */

export function CollectionsPanel({ onSaveToCollection }: { onSaveToCollection: (collectionId: string) => void }) {
  const collections = useLibraryStore((s) => s.collections);
  const requests = useLibraryStore((s) => s.requests);
  const hasHydrated = useLibraryStore((s) => s.hasHydrated);
  const addCollection = useLibraryStore((s) => s.addCollection);
  const renameCollection = useLibraryStore((s) => s.renameCollection);
  const removeCollection = useLibraryStore((s) => s.removeCollection);
  const activeRequestId = useWorkspaceStore((s) => s.activeRequestId);
  const toast = useToast();
  const [query, setQuery] = useState('');
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [renaming, setRenaming] = useState<Collection | null>(null);
  const [deleting, setDeleting] = useState<Collection | null>(null);
  const requestActions = useRequestActions();

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return collections
      .map((collection) => {
        const items = requestsOf({ requests }, collection.id);
        const matching = needle ? items.filter((r) => r.name.toLowerCase().includes(needle) || r.config.url.toLowerCase().includes(needle)) : items;
        const collectionMatches = !needle || collection.name.toLowerCase().includes(needle);
        return needle && !collectionMatches && matching.length === 0 ? null : { collection, items: needle && !collectionMatches ? matching : items };
      })
      .filter((entry): entry is NonNullable<typeof entry> => entry !== null);
  }, [collections, requests, query]);

  const toggle = (id: string) =>
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const exportJson = (collection: Collection) => {
    const document = exportCollection(collection, requestsOf({ requests }, collection.id));
    downloadFile(JSON.stringify(document, null, 2), safeFileName(collection.name, 'json'));
    toast.success('Collection exported', `${collection.name}.json`);
  };

  const onImport = async (file: File) => {
    try {
      const raw = await readFileAsJson(file);
      const result = parseCollectionImport(raw);
      if (!result.ok) {
        toast.error('Import failed', result.errors.slice(0, 3).join(' · '));
        return;
      }
      const created = useLibraryStore.getState().importCollection(result.data);
      setCollapsed((prev) => { const next = new Set(prev); next.delete(created.id); return next; });
      toast.success('Collection imported', `${result.data.name} · ${result.data.requests.length} requests${result.warnings.length ? ` · ${result.warnings[0]}` : ''}`);
    } catch (error) {
      toast.error('Import failed', error instanceof Error ? error.message : 'Could not read the file.');
    }
  };

  if (!hasHydrated) return <LoadingBlock label="Loading collections…" />;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="space-y-2 p-2">
        <SearchInput value={query} onChange={setQuery} placeholder="Search requests" />
        <div className="flex gap-1.5">
          <Button variant="secondary" size="sm" icon={<FolderPlus className="h-3.5 w-3.5" aria-hidden />} onClick={() => setRenaming({ id: '', name: '', description: '', createdAt: 0 })} className="flex-1">
            New collection
          </Button>
          <label className="inline-flex h-8 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-md border border-line bg-surface px-3 text-sm font-medium text-fg transition-colors hover:bg-surface-2">
            <FileUp className="h-3.5 w-3.5" aria-hidden />
            Import
            <input type="file" accept="application/json,.json" className="sr-only" onChange={(event) => { const file = event.target.files?.[0]; if (file) onImport(file); event.target.value = ''; }} />
          </label>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-1.5 pb-2">
        {filtered.length === 0 ? (
          <EmptyState
            icon={<FolderOpen className="h-5 w-5" aria-hidden />}
            title={collections.length === 0 ? 'No collections yet' : 'Nothing matches your search'}
            description={collections.length === 0 ? 'Create a collection and save requests into it to build a reusable API workspace.' : 'Try a different search term.'}
            className="py-8"
          />
        ) : (
          filtered.map(({ collection, items }) => {
            const isOpen = !collapsed.has(collection.id);
            return (
              <div key={collection.id} className="mb-0.5">
                <div className={`group flex items-center gap-1 rounded-md px-1 py-1 hover:bg-surface ${isOpen ? 'bg-surface/60' : ''}`}>
                  <button type="button" onClick={() => toggle(collection.id)} aria-expanded={isOpen} className="flex min-w-0 flex-1 items-center gap-1 text-left" aria-label={`${isOpen ? 'Collapse' : 'Expand'} ${collection.name}`}>
                    {isOpen ? <ChevronDown className="h-3.5 w-3.5 shrink-0 text-fg-3" aria-hidden /> : <ChevronRight className="h-3.5 w-3.5 shrink-0 text-fg-3" aria-hidden />}
                    <span className="truncate text-[13px] font-semibold text-fg">{collection.name}</span>
                    <span className="ml-auto rounded-full bg-surface-2 px-1.5 text-[10px] tabular-nums text-fg-2">{items.length}</span>
                  </button>
                  <RowMenu
                    label={`Actions for ${collection.name}`}
                    items={[
                      { label: 'Save current request here', icon: <Plus className="h-3.5 w-3.5" aria-hidden />, onSelect: () => onSaveToCollection(collection.id) },
                      { label: 'Rename', icon: <Pencil className="h-3.5 w-3.5" aria-hidden />, onSelect: () => setRenaming(collection) },
                      { label: 'Export JSON', icon: <Download className="h-3.5 w-3.5" aria-hidden />, onSelect: () => exportJson(collection) },
                      { label: 'Delete', icon: <Trash2 className="h-3.5 w-3.5" aria-hidden />, danger: true, onSelect: () => setDeleting(collection) },
                    ]}
                  />
                </div>
                {isOpen ? (
                  <div className="ml-2 border-l border-line pl-1.5">
                    {items.length === 0 ? (
                      <button type="button" onClick={() => onSaveToCollection(collection.id)} className="w-full rounded-md px-2 py-1.5 text-left text-xs text-fg-3 hover:bg-surface hover:text-fg">
                        + Save the current request here
                      </button>
                    ) : (
                      items.map((request) => <RequestRow key={request.id} request={request} active={request.id === activeRequestId} open={requestActions.open} menuItems={requestActions.menuItems} />)
                    )}
                  </div>
                ) : null}
              </div>
            );
          })
        )}
      </div>

      {requestActions.dialogs}
      <PromptDialog
        open={renaming !== null}
        title={renaming?.id === '' ? 'New collection' : 'Rename collection'}
        description="Collections group related requests, e.g. all endpoints of one API."
        fields={[
          { name: 'name', label: 'Name', value: renaming?.id === '' ? '' : renaming?.name ?? '', autoFocus: true, placeholder: 'Authentication API' },
          { name: 'description', label: 'Description', value: renaming?.description ?? '', multiline: true },
        ]}
        submitLabel={renaming?.id === '' ? 'Create' : 'Save'}
        onClose={(values) => {
          if (values?.name) {
            if (renaming?.id === '') addCollection(values.name.trim(), values.description?.trim());
            else if (renaming) renameCollection(renaming.id, values.name.trim(), values.description?.trim());
          }
          setRenaming(null);
        }}
      />

      <Modal
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title="Delete collection?"
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleting(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              autoFocus
              onClick={() => {
                if (deleting) {
                  removeCollection(deleting.id);
                  toast.success(`Deleted "${deleting.name}"`);
                }
                setDeleting(null);
              }}
            >
              Delete
            </Button>
          </>
        }
      >
        <p className="text-sm text-fg-2">
          <span className="font-medium text-fg">{deleting?.name}</span> and its {deleting ? requestsOf({ requests }, deleting.id).length : 0} requests will be permanently removed from this browser.
        </p>
      </Modal>
    </div>
  );
}

/* --------------------------------- History --------------------------------- */

export function HistoryPanel() {
  const history = useLibraryStore((s) => s.history);
  const hasHydrated = useLibraryStore((s) => s.hasHydrated);
  const removeHistory = useLibraryStore((s) => s.removeHistory);
  const clearHistory = useLibraryStore((s) => s.clearHistory);
  const loadRequest = useWorkspaceStore((s) => s.loadRequest);
  const setMobileSidebarOpen = useWorkspaceStore((s) => s.setMobileSidebarOpen);
  const toast = useToast();
  const [method, setMethod] = useState<HttpMethod | ''>('');
  const [query, setQuery] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return history.filter((entry) => (method === '' || entry.method === method) && (!needle || entry.url.toLowerCase().includes(needle)));
  }, [history, method, query]);

  const grouped = useMemo(() => {
    const groups = new Map<string, typeof filtered>();
    for (const entry of filtered) {
      const key = dayKey(entry.timestamp);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(entry);
    }
    return [...groups.entries()];
  }, [filtered]);

  const open = (entry: (typeof history)[number]) => {
    loadRequest(entry.config);
    setMobileSidebarOpen(false);
    toast.info('Loaded from history', 'Authorization credentials are never stored in history — add them again if the request needs them.');
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="space-y-2 p-2">
        <div className="flex gap-1.5">
          <SearchInput value={query} onChange={setQuery} placeholder="Search history" />
          <Select
            value={method}
            onChange={(event) => setMethod(event.target.value as HttpMethod | '')}
            aria-label="Filter by method"
            options={[{ value: '', label: 'All methods' }, ...HTTP_METHODS.map((m) => ({ value: m, label: m }))]}
            className="w-[120px] shrink-0"
          />
        </div>
        <div className="flex items-center justify-between px-1 text-xs text-fg-3">
          <span>{filtered.length} of {history.length} entries</span>
          <Button variant="ghost" size="xs" icon={<Trash2 className="h-3.5 w-3.5" aria-hidden />} onClick={() => setConfirmClear(true)} disabled={history.length === 0} className="text-danger hover:bg-danger-soft hover:text-danger">
            Clear all
          </Button>
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-1.5 pb-2">
        {!hasHydrated ? (
          <LoadingBlock label="Loading history…" />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<History className="h-5 w-5" aria-hidden />}
            title={history.length === 0 ? 'No history yet' : 'Nothing matches your filters'}
            description={history.length === 0 ? 'Every request you send is listed here with its status, time and size.' : 'Try another method or search term.'}
            className="py-8"
          />
        ) : (
          grouped.map(([key, entries]) => (
            <div key={key} className="mb-1">
              <div className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wide text-fg-3">{relativeDay(entries[0].timestamp)}</div>
              {entries.map((entry) => (
                <div key={entry.id} role="button" tabIndex={0} onClick={() => open(entry)} onKeyDown={(event) => { if (event.key === 'Enter') open(entry); }} className="group flex cursor-pointer items-start gap-2 rounded-md px-2 py-1.5 hover:bg-surface">
                  <MethodBadge method={entry.method} className="mt-0.5 w-[52px] shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-mono text-[11.5px] text-fg">{entry.url}</div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-fg-3">
                      {entry.ok ? <StatusBadge status={entry.status} className="px-1 py-0 text-[10px]" /> : <span className="font-medium text-danger">Failed</span>}
                      <span className="tabular-nums">{formatDuration(entry.time)}</span>
                      {entry.size !== null ? <span className="tabular-nums">{formatBytes(entry.size)}</span> : null}
                      <span>{formatTimeOnly(entry.timestamp)}</span>
                    </div>
                  </div>
                  <button type="button" onClick={(event) => { event.stopPropagation(); removeHistory(entry.id); }} aria-label="Delete entry" className="mt-0.5 rounded p-1 text-fg-3 opacity-0 hover:bg-danger-soft hover:text-danger group-hover:opacity-100 focus:opacity-100">
                    <Trash2 className="h-3 w-3" aria-hidden />
                  </button>
                </div>
              ))}
            </div>
          ))
        )}
      </div>

      <Modal
        open={confirmClear}
        onClose={() => setConfirmClear(false)}
        title="Clear all history?"
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmClear(false)}>Cancel</Button>
            <Button variant="danger" autoFocus onClick={() => { clearHistory(); setConfirmClear(false); toast.success('History cleared'); }}>Clear history</Button>
          </>
        }
      >
        <p className="text-sm text-fg-2">{history.length} entries will be removed from this browser. Collections and saved requests are not affected.</p>
      </Modal>
    </div>
  );
}

/* ------------------------------ Saved requests ------------------------------ */

export function SavedRequestsPanel() {
  const requests = useLibraryStore((s) => s.requests);
  const collections = useLibraryStore((s) => s.collections);
  const hasHydrated = useLibraryStore((s) => s.hasHydrated);
  const activeRequestId = useWorkspaceStore((s) => s.activeRequestId);
  const requestActions = useRequestActions();
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return requests
      .filter((r) => !needle || r.name.toLowerCase().includes(needle) || r.config.url.toLowerCase().includes(needle))
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }, [requests, query]);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="p-2">
        <SearchInput value={query} onChange={setQuery} placeholder="Search saved requests" />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-1.5 pb-2">
        {!hasHydrated ? (
          <LoadingBlock label="Loading requests…" />
        ) : filtered.length === 0 ? (
          <EmptyState icon={<FolderOpen className="h-5 w-5" aria-hidden />} title={requests.length === 0 ? 'No saved requests' : 'Nothing matches your search'} description={requests.length === 0 ? 'Press Save (or Ctrl+S) in the request builder to keep a request for later.' : 'Try a different search term.'} className="py-8" />
        ) : (
          filtered.map((request) => (
            <div key={request.id}>
              <RequestRow request={request} active={request.id === activeRequestId} open={requestActions.open} menuItems={requestActions.menuItems} />
              <div className="px-2 pb-0.5 text-[10.5px] uppercase tracking-wide text-fg-3">{collections.find((c) => c.id === request.collectionId)?.name ?? 'No collection'}</div>
            </div>
          ))
        )}
      </div>
      {requestActions.dialogs}
    </div>
  );
}

export type { FormEvent };

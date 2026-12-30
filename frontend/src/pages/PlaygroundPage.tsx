import { useEffect, useMemo, useState } from 'react';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { Menu, Moon, PanelLeftOpen, Sun, X } from 'lucide-react';
import type { SidebarView } from '@/types';
import { useLibraryStore } from '@/stores/library';
import { useSessionStore } from '@/stores/session';
import { useWorkspaceStore } from '@/stores/workspace';
import { useSettingsStore } from '@/stores/settings';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/ConfirmDialog';
import { Button } from '@/components/ui/Button';
import { RequestBuilder } from '@/components/request/RequestBuilder';
import { requestTabItems } from '@/components/request/RequestTabs';
import { AuthorizationEditor, BodyEditor, HeadersEditor, ParamsEditor } from '@/components/request/RequestConfigEditors';
import { ResponseViewer } from '@/components/response/ResponseViewer';
import { Sidebar } from '@/components/playground/Sidebar';
import { SaveRequestDialog } from '@/components/playground/Dialogs';
import { EnvironmentPanel } from '@/components/playground/EnvironmentPanel';
import { SettingsPanel } from '@/components/playground/SettingsPanel';
import { DeveloperToolsPanel } from '@/components/playground/DeveloperToolsPanel';
import { Logo } from '@/components/layout/Logo';
import { Tabs } from '@/components/ui/Tabs';
import { useTheme } from '@/hooks/useTheme';
import { buildSeed, sampleRequest } from '@/services/seed';
import { configForStorage } from '@/lib/sensitive';
import { GITHUB_URL } from '@/config';

type PanelView = Exclude<SidebarView, 'collections' | 'history' | 'saved'>;

const PANEL_TITLES: Record<PanelView, { title: string; description: string }> = {
  environment: { title: 'Environment', description: 'Define variables once and reuse them in every request.' },
  tools: { title: 'Developer Tools', description: 'UUID, Base64, URL, JWT, JSON table and timestamp helpers.' },
  settings: { title: 'Settings', description: 'Theme, timeouts, proxy and data management.' },
};

export default function PlaygroundPage() {
  useTheme();
  const toast = useToast();
  const confirm = useConfirm();
  const request = useWorkspaceStore((s) => s.request);
  const activeTab = useWorkspaceStore((s) => s.activeTab);
  const setActiveTab = useWorkspaceStore((s) => s.setActiveTab);
  const sidebarView = useWorkspaceStore((s) => s.sidebarView);
  const setSidebarView = useWorkspaceStore((s) => s.setSidebarView);
  const responseHeight = useWorkspaceStore((s) => s.responseHeight);
  const sidebarCollapsed = useWorkspaceStore((s) => s.sidebarCollapsed);
  const toggleSidebarCollapsed = useWorkspaceStore((s) => s.toggleSidebarCollapsed);
  const setMobileSidebarOpen = useWorkspaceStore((s) => s.setMobileSidebarOpen);
  const activeRequestId = useWorkspaceStore((s) => s.activeRequestId);
  const clearRequest = useWorkspaceStore((s) => s.clearRequest);
  const workspaceHydrated = useWorkspaceStore((s) => s.hasHydrated);
  const libraryHydrated = useLibraryStore((s) => s.hasHydrated);
  const seeded = useLibraryStore((s) => s.seeded);
  const theme = useSettingsStore((s) => s.theme);
  const setSettings = useSettingsStore((s) => s.setSettings);
  const sending = useSessionStore((s) => s.sending);
  const isDesktop = useMediaQuery('(min-width: 768px)');
  const [saveDialog, setSaveDialog] = useState<{ open: boolean; collectionId?: string; key: number }>({ open: false, key: 0 });

  const savedRequest = useLibraryStore((s) => s.requests.find((r) => r.id === activeRequestId));
  const dirty = useMemo(() => {
    if (!savedRequest) return false;
    return JSON.stringify({ ...request, auth: { ...request.auth } }) !== JSON.stringify(savedRequest.config);
  }, [request, savedRequest]);

  /* ------------------------------ First launch ------------------------------ */
  useEffect(() => {
    if (!libraryHydrated || seeded) return;
    useLibraryStore.getState().applySeed(buildSeed());
    const workspace = useWorkspaceStore.getState();
    if (!workspace.activeEnvironmentId) workspace.setActiveEnvironment('env_sandbox');
  }, [libraryHydrated, seeded]);

  useEffect(() => {
    if (!workspaceHydrated || !libraryHydrated) return;
    const workspace = useWorkspaceStore.getState();
    if (!workspace.activeRequestId && workspace.request.url.trim() === '' && workspace.request.method === 'GET') {
      workspace.loadRequest(sampleRequest());
    }
  }, [workspaceHydrated, libraryHydrated]);

  /* --------------------------- Actions & shortcuts --------------------------- */
  const saveActive = () => {
    const library = useLibraryStore.getState();
    const workspace = useWorkspaceStore.getState();
    const saved = library.requests.find((r) => r.id === workspace.activeRequestId);
    if (!saved) {
      setSaveDialog((d) => ({ open: true, key: d.key + 1 }));
      return;
    }
    const record = library.saveRequest({
      id: saved.id,
      collectionId: saved.collectionId,
      name: saved.name,
      description: saved.description,
      config: configForStorage(workspace.request, workspace.request.auth.persist),
    });
    workspace.loadRequest({ ...workspace.request, auth: { ...workspace.request.auth } }, record.id);
    toast.success('Request saved', `"${record.name}" was updated.`);
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey)) return;
      const key = event.key.toLowerCase();
      if (key === 'enter') {
        event.preventDefault();
        void useSessionStore.getState().send();
      } else if (key === 's') {
        event.preventDefault();
        saveActive();
      } else if (key === 'l') {
        event.preventDefault();
        document.getElementById('url-input')?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onClear = async () => {
    const ok = await confirm({
      title: 'Clear the current request?',
      message: 'The URL, parameters, headers, authorization and body will be reset. Saved requests are not affected.',
      confirmLabel: 'Clear request',
      danger: true,
    });
    if (ok) {
      clearRequest();
      toast.info('Request cleared');
    }
  };

  const startResize = (event: React.PointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    const onMove = (move: PointerEvent) => useWorkspaceStore.getState().setResponseHeight(window.innerHeight - move.clientY);
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
    document.body.style.cursor = 'row-resize';
    document.body.style.userSelect = 'none';
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const panelView = sidebarView === 'environment' || sidebarView === 'tools' || sidebarView === 'settings' ? sidebarView : null;
  const enabledParams = request.params.filter((p) => p.enabled && p.key.trim()).length;
  const enabledHeaders = request.headers.filter((h) => h.enabled && h.key.trim()).length;
  const authLabel = request.auth.type === 'none' ? '' : request.auth.type === 'apikey' ? 'key' : request.auth.type;
  const requestName = savedRequest?.name ?? 'Untitled request';

  return (
    <div className="flex h-dvh min-h-0 flex-col overflow-hidden">
      <header className="flex h-12 shrink-0 items-center gap-2 border-b border-line bg-panel px-2 sm:px-3">
        <button type="button" onClick={() => setMobileSidebarOpen(true)} aria-label="Open menu" className="rounded-md p-1.5 text-fg-2 hover:bg-surface hover:text-fg lg:hidden">
          <Menu className="h-5 w-5" aria-hidden />
        </button>
        {sidebarCollapsed ? (
          <button type="button" onClick={toggleSidebarCollapsed} aria-label="Show sidebar" data-tip="Show sidebar" className="hidden rounded-md p-1.5 text-fg-2 hover:bg-surface hover:text-fg lg:block">
            <PanelLeftOpen className="h-4 w-4" aria-hidden />
          </button>
        ) : null}
        <div className="hidden lg:block">
          <Logo />
        </div>
        <div className="hidden min-w-0 items-center gap-2 md:flex">
          {panelView ? null : (
            <>
              <span className="truncate text-sm font-medium text-fg">{requestName}</span>
              {dirty ? <span data-tip="Unsaved changes — press Ctrl+S to save" className="h-2 w-2 rounded-full bg-warning" aria-label="Unsaved changes" /> : null}
            </>
          )}
        </div>
        <div className="ml-auto flex items-center gap-1">
          <Button variant="ghost" size="sm" onClick={() => setSettings({ theme: theme === 'dark' ? 'light' : 'dark' })} aria-label="Toggle theme" data-tip="Toggle theme">
            {theme === 'light' ? <Moon className="h-4 w-4" aria-hidden /> : <Sun className="h-4 w-4" aria-hidden />}
          </Button>
          <a href={GITHUB_URL} target="_blank" rel="noreferrer" className="rounded-md px-2 py-1 text-xs text-fg-2 hover:bg-surface hover:text-fg" data-tip="Source on GitHub">
            GitHub
          </a>
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        <Sidebar onSaveToCollection={(collectionId) => setSaveDialog((d) => ({ open: true, collectionId, key: d.key + 1 }))} />

        <main className="flex min-w-0 flex-1 flex-col">
          {panelView ? (
            <div className="flex h-full min-h-0 flex-col">
              <div className="flex shrink-0 items-start justify-between gap-3 border-b border-line bg-panel px-4 py-3">
                <div>
                  <h1 className="text-base font-semibold text-fg">{PANEL_TITLES[panelView].title}</h1>
                  <p className="text-sm text-fg-2">{PANEL_TITLES[panelView].description}</p>
                </div>
                <Button variant="ghost" size="icon-sm" onClick={() => setSidebarView('collections')} aria-label="Back to request builder" data-tip="Back to request builder">
                  <X className="h-4 w-4" aria-hidden />
                </Button>
              </div>
              <div className="min-h-0 flex-1 p-3 sm:p-4">
                {panelView === 'environment' ? <EnvironmentPanel /> : null}
                {panelView === 'settings' ? <SettingsPanel /> : null}
                {panelView === 'tools' ? <DeveloperToolsPanel /> : null}
              </div>
            </div>
          ) : (
            <div className={isDesktop ? 'contents' : 'flex min-h-0 flex-1 flex-col overflow-y-auto'}>
              <section className={isDesktop ? 'flex min-h-0 flex-1 flex-col overflow-y-auto' : 'flex shrink-0 flex-col'}>
                <div className="space-y-2 border-b border-line bg-panel px-3 pt-3 pb-2">
                  <RequestBuilder onSave={saveActive} onClear={() => void onClear()} sending={sending} />
                </div>
                <div className="sticky top-0 z-10 bg-panel px-3">
                  <Tabs items={requestTabItems(enabledParams, enabledHeaders, authLabel)} value={activeTab} onChange={setActiveTab} ariaLabel="Request configuration" />
                </div>
                <div className="px-3 py-3">
                  {activeTab === 'params' ? <ParamsEditor /> : null}
                  {activeTab === 'headers' ? <HeadersEditor /> : null}
                  {activeTab === 'auth' ? <AuthorizationEditor /> : null}
                  {activeTab === 'body' ? <BodyEditor /> : null}
                </div>
              </section>

              {isDesktop ? (
                <div
                  role="separator"
                  aria-orientation="horizontal"
                  aria-label="Drag to resize the response pane"
                  onPointerDown={startResize}
                  className="group flex h-2 shrink-0 cursor-row-resize items-center justify-center bg-canvas transition-colors hover:bg-accent/20"
                >
                  <span className="h-0.5 w-10 rounded-full bg-line-strong group-hover:bg-accent" aria-hidden />
                </div>
              ) : (
                <div className="h-2 shrink-0 bg-canvas" aria-hidden />
              )}

              {/* On small screens the response sits below the request in one scrolling column. */}
              <section
                className={isDesktop ? 'shrink-0 overflow-hidden border-t border-line bg-panel' : 'shrink-0 border-t border-line bg-panel'}
                style={{ height: isDesktop ? responseHeight : 'min(70vh, 640px)' }}
              >
                <ResponseViewer />
              </section>
            </div>
          )}
        </main>
      </div>

      <SaveRequestDialog key={saveDialog.key} open={saveDialog.open} presetCollectionId={saveDialog.collectionId} onClose={() => setSaveDialog((d) => ({ ...d, open: false }))} />
    </div>
  );
}

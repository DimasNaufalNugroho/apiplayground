import { Bookmark, FolderOpen, Globe, History, PanelLeftClose, Settings, Wrench, X } from 'lucide-react';
import type { ReactNode } from 'react';
import type { SidebarView } from '@/types';
import { useLibraryStore } from '@/stores/library';
import { useWorkspaceStore } from '@/stores/workspace';
import { APP_NAME } from '@/config';
import { CollectionsPanel, HistoryPanel, SavedRequestsPanel } from './SidebarPanels';
import { Logo } from '@/components/layout/Logo';

const NAV: Array<{ id: SidebarView; label: string; icon: ReactNode }> = [
  { id: 'collections', label: 'Collections', icon: <FolderOpen className="h-4 w-4" aria-hidden /> },
  { id: 'history', label: 'History', icon: <History className="h-4 w-4" aria-hidden /> },
  { id: 'saved', label: 'Saved Requests', icon: <Bookmark className="h-4 w-4" aria-hidden /> },
  { id: 'environment', label: 'Environment', icon: <Globe className="h-4 w-4" aria-hidden /> },
  { id: 'tools', label: 'Developer Tools', icon: <Wrench className="h-4 w-4" aria-hidden /> },
  { id: 'settings', label: 'Settings', icon: <Settings className="h-4 w-4" aria-hidden /> },
];

function SidebarBody({ onSaveToCollection }: { onSaveToCollection: (collectionId: string) => void }) {
  const view = useWorkspaceStore((s) => s.sidebarView);
  const setView = useWorkspaceStore((s) => s.setSidebarView);
  const historyCount = useLibraryStore((s) => s.history.length);
  const savedCount = useLibraryStore((s) => s.requests.length);
  const envCount = useLibraryStore((s) => s.environments.length);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <nav className="space-y-0.5 border-b border-line p-2" aria-label="Workspace sections">
        {NAV.map((item) => {
          const active = view === item.id;
          const count = item.id === 'history' ? historyCount : item.id === 'saved' ? savedCount : item.id === 'environment' ? envCount : undefined;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setView(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[13px] font-medium transition-colors ${
                active ? 'bg-accent-soft text-accent' : 'text-fg-2 hover:bg-surface hover:text-fg'
              }`}
            >
              {item.icon}
              <span className="flex-1 text-left">{item.label}</span>
              {count !== undefined ? <span className={`rounded-full px-1.5 text-[10px] tabular-nums ${active ? 'bg-accent/20 text-accent' : 'bg-surface-2 text-fg-3'}`}>{count}</span> : null}
            </button>
          );
        })}
      </nav>
      <div className="min-h-0 flex-1">
        {view === 'collections' ? <CollectionsPanel onSaveToCollection={onSaveToCollection} /> : null}
        {view === 'history' ? <HistoryPanel /> : null}
        {view === 'saved' ? <SavedRequestsPanel /> : null}
        {view === 'environment' || view === 'tools' || view === 'settings' ? (
          <p className="px-4 py-6 text-xs leading-relaxed text-fg-3">
            {view === 'environment' ? 'Environments are edited in the main panel. Pick a section on the left to switch back.' : view === 'tools' ? 'Developer tools open in the main panel.' : 'Settings open in the main panel.'}
          </p>
        ) : null}
      </div>
    </div>
  );
}

export function Sidebar({ onSaveToCollection }: { onSaveToCollection: (collectionId: string) => void }) {
  const collapsed = useWorkspaceStore((s) => s.sidebarCollapsed);
  const mobileOpen = useWorkspaceStore((s) => s.mobileSidebarOpen);
  const setMobileSidebarOpen = useWorkspaceStore((s) => s.setMobileSidebarOpen);
  const toggleCollapsed = useWorkspaceStore((s) => s.toggleSidebarCollapsed);

  return (
    <>
      {/* Desktop sidebar */}
      <aside className={`hidden shrink-0 flex-col border-r border-line bg-panel-2 transition-[width] duration-200 lg:flex ${collapsed ? 'w-0 overflow-hidden border-r-0' : 'w-[292px]'}`}>
        <div className="flex h-12 shrink-0 items-center justify-between border-b border-line px-3">
          <Logo compact />
          <button type="button" onClick={toggleCollapsed} aria-label="Collapse sidebar" data-tip="Collapse sidebar" data-tip-pos="left" className="rounded p-1.5 text-fg-3 hover:bg-surface hover:text-fg">
            <PanelLeftClose className="h-4 w-4" aria-hidden />
          </button>
        </div>
        <div className="min-h-0 flex-1">
          <SidebarBody onSaveToCollection={onSaveToCollection} />
        </div>
        <div className="border-t border-line px-3 py-2 text-[11px] text-fg-3">{APP_NAME} · data stays in this browser</div>
      </aside>

      {/* Mobile drawer */}
      {mobileOpen ? <div className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm lg:hidden" onClick={() => setMobileSidebarOpen(false)} aria-hidden /> : null}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-[300px] max-w-[85vw] flex-col border-r border-line bg-panel-2 shadow-modal transition-transform duration-200 lg:hidden ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
        aria-hidden={!mobileOpen}
      >
        <div className="flex h-12 shrink-0 items-center justify-between border-b border-line px-3">
          <Logo />
          <button type="button" onClick={() => setMobileSidebarOpen(false)} aria-label="Close menu" className="rounded p-1.5 text-fg-3 hover:bg-surface hover:text-fg">
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>
        <div className="min-h-0 flex-1">
          <SidebarBody onSaveToCollection={onSaveToCollection} />
        </div>
      </aside>
    </>
  );
}

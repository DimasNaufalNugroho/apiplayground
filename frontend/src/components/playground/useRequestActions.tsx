import { useState, type ReactNode } from 'react';
import { Copy, ExternalLink, FolderInput, Pencil, Trash2 } from 'lucide-react';
import type { SavedRequest } from '@/types';
import { useLibraryStore } from '@/stores/library';
import { useWorkspaceStore } from '@/stores/workspace';
import { hasAuthSecrets } from '@/lib/sensitive';
import { useToast } from '@/components/ui/Toast';
import type { MenuItem } from '@/components/ui/Menu';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { MoveRequestDialog, PromptDialog } from './Dialogs';

/**
 * Shared actions for saved requests (open, rename, duplicate, move, delete)
 * used by the collections tree and the flat "Saved Requests" list.
 */
export function useRequestActions() {
  const renameRequest = useLibraryStore((s) => s.renameRequest);
  const duplicateRequest = useLibraryStore((s) => s.duplicateRequest);
  const removeRequest = useLibraryStore((s) => s.removeRequest);
  const loadRequest = useWorkspaceStore((s) => s.loadRequest);
  const setSidebarView = useWorkspaceStore((s) => s.setSidebarView);
  const setMobileSidebarOpen = useWorkspaceStore((s) => s.setMobileSidebarOpen);
  const toast = useToast();
  const [renaming, setRenaming] = useState<SavedRequest | null>(null);
  const [moving, setMoving] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<SavedRequest | null>(null);

  const open = (request: SavedRequest) => {
    loadRequest(request.config, request.id);
    setSidebarView('collections');
    setMobileSidebarOpen(false);
    if (request.config.auth.type !== 'none' && !hasAuthSecrets(request.config.auth)) {
      toast.info('Credentials were not stored', 'Enter the token in the Authorization tab before sending this request.');
    } else {
      toast.success(`Opened "${request.name}"`);
    }
  };

  const menuItems = (request: SavedRequest): MenuItem[] => [
    { label: 'Open', icon: <ExternalLink className="h-3.5 w-3.5" aria-hidden />, onSelect: () => open(request) },
    { label: 'Rename', icon: <Pencil className="h-3.5 w-3.5" aria-hidden />, onSelect: () => setRenaming(request) },
    {
      label: 'Duplicate',
      icon: <Copy className="h-3.5 w-3.5" aria-hidden />,
      onSelect: () => {
        duplicateRequest(request.id);
        toast.success('Request duplicated', `"${request.name}" was copied.`);
      },
    },
    { label: 'Move to…', icon: <FolderInput className="h-3.5 w-3.5" aria-hidden />, onSelect: () => setMoving(request.id) },
    { label: 'Delete', icon: <Trash2 className="h-3.5 w-3.5" aria-hidden />, danger: true, onSelect: () => setDeleting(request) },
  ];

  const dialogs: ReactNode = (
    <>
      <PromptDialog
        open={renaming !== null}
        title="Rename request"
        fields={[
          { name: 'name', label: 'Name', value: renaming?.name ?? '', autoFocus: true },
          { name: 'description', label: 'Description', value: renaming?.description ?? '' },
        ]}
        onClose={(values) => {
          if (values?.name && renaming) renameRequest(renaming.id, values.name.trim(), values.description?.trim());
          setRenaming(null);
        }}
      />
      <MoveRequestDialog open={moving !== null} requestId={moving} onClose={() => setMoving(null)} />
      <Modal
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title="Delete request?"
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
                  removeRequest(deleting.id);
                  if (useWorkspaceStore.getState().activeRequestId === deleting.id) useWorkspaceStore.setState({ activeRequestId: null });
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
          <span className="font-medium text-fg">{deleting?.name}</span> will be removed from this browser. This cannot be undone.
        </p>
      </Modal>
    </>
  );

  return { open, menuItems, dialogs };
}

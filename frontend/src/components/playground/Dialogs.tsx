import { useState } from 'react';
import type { Collection } from '@/types';
import { useLibraryStore } from '@/stores/library';
import { useWorkspaceStore } from '@/stores/workspace';
import { configForStorage } from '@/lib/sensitive';
import { useToast } from '@/components/ui/Toast';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';

/* ------------------------------ Prompt dialog ------------------------------ */

export interface PromptField {
  name: string;
  label: string;
  value: string;
  placeholder?: string;
  multiline?: boolean;
  autoFocus?: boolean;
}

export function PromptDialog({
  open,
  title,
  description,
  fields,
  submitLabel = 'Save',
  onClose,
}: {
  open: boolean;
  title: string;
  description?: string;
  fields: PromptField[];
  submitLabel?: string;
  onClose: (values: Record<string, string> | null) => void;
}) {
  const [values, setValues] = useState<Record<string, string>>({});
  const current = (name: string) => values[name] ?? fields.find((f) => f.name === name)?.value ?? '';
  const invalid = fields.some((f) => f.name === 'name' && current('name').trim() === '');

  const submit = () => {
    if (invalid) return;
    onClose(Object.fromEntries(fields.map((f) => [f.name, current(f.name)])));
    setValues({});
  };

  return (
    <Modal
      open={open}
      onClose={() => {
        setValues({});
        onClose(null);
      }}
      title={title}
      description={description}
      footer={
        <>
          <Button
            variant="secondary"
            onClick={() => {
              setValues({});
              onClose(null);
            }}
          >
            Cancel
          </Button>
          <Button variant="primary" onClick={submit} disabled={invalid}>
            {submitLabel}
          </Button>
        </>
      }
    >
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        {fields.map((field) => (
          <label key={field.name} className="block">
            <span className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-fg-2">{field.label}</span>
            {field.multiline ? (
              <textarea
                value={current(field.name)}
                onChange={(event) => setValues((v) => ({ ...v, [field.name]: event.target.value }))}
                placeholder={field.placeholder}
                rows={3}
                className="w-full rounded-md border border-line bg-panel px-3 py-2 text-sm text-fg focus:border-accent focus:outline-none"
              />
            ) : (
              <Input
                value={current(field.name)}
                onChange={(event) => setValues((v) => ({ ...v, [field.name]: event.target.value }))}
                placeholder={field.placeholder}
                autoFocus={field.autoFocus}
                onFocus={(event) => field.autoFocus && event.target.select()}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.shiftKey) {
                    event.preventDefault();
                    submit();
                  }
                }}
              />
            )}
          </label>
        ))}
        <button type="submit" className="hidden" aria-hidden tabIndex={-1} />
      </form>
    </Modal>
  );
}

/* ----------------------------- Save request ----------------------------- */

export function SaveRequestDialog({ open, presetCollectionId, onClose }: { open: boolean; presetCollectionId?: string; onClose: () => void }) {
  const collections = useLibraryStore((s) => s.collections);
  const saveRequest = useLibraryStore((s) => s.saveRequest);
  const addCollection = useLibraryStore((s) => s.addCollection);
  const request = useWorkspaceStore((s) => s.request);
  const activeRequestId = useWorkspaceStore((s) => s.activeRequestId);
  const loadRequest = useWorkspaceStore((s) => s.loadRequest);
  const saved = useLibraryStore((s) => s.requests.find((r) => r.id === activeRequestId));
  const toast = useToast();
  const [name, setName] = useState(saved?.name ?? '');
  const [description, setDescription] = useState(saved?.description ?? '');
  const [collectionId, setCollectionId] = useState(presetCollectionId ?? saved?.collectionId ?? collections[0]?.id ?? '');
  const [newCollection, setNewCollection] = useState('');
  const [persistAuth, setPersistAuth] = useState(request.auth.persist);

  const persist = () => {
    const target = newCollection.trim() ? addCollection(newCollection.trim()).id : collectionId;
    if (!target) {
      toast.warning('Choose a collection', 'Create or select a collection to save the request.');
      return;
    }
    const record = saveRequest({
      id: activeRequestId ?? undefined,
      collectionId: target,
      name: name.trim() || 'Untitled request',
      description: description.trim(),
      config: configForStorage(request, persistAuth),
    });
    loadRequest({ ...request, auth: { ...request.auth, persist: persistAuth } }, record.id);
    toast.success('Request saved', `"${record.name}" is stored in ${collections.find((c) => c.id === target)?.name ?? newCollection.trim()}.`);
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={activeRequestId ? 'Update saved request' : 'Save request'}
      description="Saved requests are stored in this browser (IndexedDB). Export a collection to share it."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={persist}>
            {activeRequestId ? 'Update' : 'Save'}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-fg-2">Name</span>
          <Input value={name} onChange={(event) => setName(event.target.value)} placeholder="Get user profile" autoFocus />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-fg-2">Description</span>
          <Input value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Optional note shown under the request name" />
        </label>
        <div className="space-y-2">
          <span className="block text-xs font-medium uppercase tracking-wide text-fg-2">Collection</span>
          <select
            value={collectionId}
            onChange={(event) => {
              setCollectionId(event.target.value);
              setNewCollection('');
            }}
            className="h-9 w-full rounded-md border border-line bg-panel px-3 text-sm text-fg focus:border-accent focus:outline-none"
          >
            {collections.length === 0 ? <option value="">No collections yet — create one below</option> : null}
            {collections.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <div className="flex items-center gap-2">
            <Input value={newCollection} onChange={(event) => setNewCollection(event.target.value)} placeholder="…or create a new collection" />
            <Button
              variant="secondary"
              size="sm"
              disabled={newCollection.trim() === ''}
              onClick={() => {
                const created = addCollection(newCollection.trim());
                setCollectionId(created.id);
                setNewCollection('');
              }}
            >
              Create
            </Button>
          </div>
        </div>
        {request.auth.type !== 'none' ? (
          <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-line bg-surface p-3">
            <input type="checkbox" checked={persistAuth} onChange={(event) => setPersistAuth(event.target.checked)} className="mt-0.5 h-4 w-4 cursor-pointer accent-[var(--accent)]" />
            <span>
              <span className="block text-sm font-medium text-fg">Save authorization credentials with this request</span>
              <span className="block text-xs text-fg-2">Off by default. Only enable it for non-production tokens on a device you trust.</span>
            </span>
          </label>
        ) : null}
      </div>
    </Modal>
  );
}

/* ------------------------------ Move request ------------------------------ */

export function MoveRequestDialog({
  open,
  requestId,
  onClose,
}: {
  open: boolean;
  requestId: string | null;
  onClose: () => void;
}) {
  const collections = useLibraryStore((s) => s.collections);
  const requests = useLibraryStore((s) => s.requests);
  const moveRequest = useLibraryStore((s) => s.moveRequest);
  const toast = useToast();
  const request = requests.find((r) => r.id === requestId);
  const [target, setTarget] = useState<string | null>(null);

  if (!request) return null;
  const value = target ?? request.collectionId;

  const move = () => {
    moveRequest(request.id, value);
    toast.success('Request moved', `"${request.name}" is now in ${collections.find((c: Collection) => c.id === value)?.name ?? 'the selected collection'}.`);
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={() => {
        setTarget(null);
        onClose();
      }}
      title="Move request"
      description={`Move "${request.name}" to another collection.`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={move}>
            Move
          </Button>
        </>
      }
    >
      <select value={value} onChange={(event) => setTarget(event.target.value)} className="h-9 w-full rounded-md border border-line bg-panel px-3 text-sm text-fg focus:border-accent focus:outline-none">
        {collections.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </select>
    </Modal>
  );
}

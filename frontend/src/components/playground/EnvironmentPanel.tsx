import { useEffect, useState } from 'react';
import { Copy as CopyIcon, Eye, EyeOff, Plus, Trash2 } from 'lucide-react';
import type { Environment, EnvVariable } from '@/types';
import { useLibraryStore } from '@/stores/library';
import { useWorkspaceStore } from '@/stores/workspace';
import { copyToClipboard } from '@/lib/transfer';
import { useToast } from '@/components/ui/Toast';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { EmptyState, Toggle } from '@/components/ui/Misc';
import { RowMenu } from '@/components/ui/Menu';
import { PromptDialog } from './Dialogs';

/**
 * Environment manager: pick the active environment on the left, edit its
 * variables on the right. A trailing empty row is always kept so the user can keep typing.
 */

export function EnvironmentPanel() {
  const environments = useLibraryStore((s) => s.environments);
  const activeEnvironmentId = useWorkspaceStore((s) => s.activeEnvironmentId);
  const setActiveEnvironment = useWorkspaceStore((s) => s.setActiveEnvironment);
  const addEnvironment = useLibraryStore((s) => s.addEnvironment);
  const addVariable = useLibraryStore((s) => s.addVariable);
  const removeEnvironment = useLibraryStore((s) => s.removeEnvironment);
  const duplicateEnvironment = useLibraryStore((s) => s.duplicateEnvironment);
  const toast = useToast();
  const [renaming, setRenaming] = useState<Environment | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Environment | null>(null);

  const active = environments.find((e) => e.id === activeEnvironmentId) ?? environments[0] ?? null;

  const create = () => {
    const env = addEnvironment('New environment');
    addVariable(env.id);
    setActiveEnvironment(env.id);
  };

  return (
    <div className="grid h-full min-h-0 gap-4 lg:grid-cols-[260px_minmax(0,1fr)]">
      <div className="flex min-h-0 flex-col rounded-lg border border-line bg-panel">
        <div className="flex items-center justify-between border-b border-line px-3 py-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-fg-2">Environments</span>
          <Button variant="ghost" size="icon-sm" aria-label="New environment" data-tip="New environment" onClick={create}>
            <Plus className="h-4 w-4" aria-hidden />
          </Button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-1.5">
          {environments.length === 0 ? (
            <p className="px-2 py-4 text-xs leading-relaxed text-fg-3">
              No environments yet. Create one to reuse values such as <code className="font-mono text-fg-2">{'{{base_url}}'}</code> across requests.
            </p>
          ) : (
            environments.map((env) => {
              const isActive = env.id === active?.id;
              return (
                <div key={env.id} className={`group flex items-center gap-1 rounded-md px-2 py-1.5 ${isActive ? 'bg-accent-soft' : 'hover:bg-surface'}`}>
                  <button type="button" onClick={() => setActiveEnvironment(env.id)} className="min-w-0 flex-1 text-left" aria-pressed={isActive}>
                    <div className={`truncate text-[13px] font-medium ${isActive ? 'text-accent' : 'text-fg'}`}>{env.name}</div>
                    <div className="text-[11px] text-fg-3">
                      {env.variables.filter((v) => v.key.trim() !== '').length} variables{isActive ? ' · active' : ''}
                    </div>
                  </button>
                  <RowMenu
                    label={`Actions for ${env.name}`}
                    items={[
                      { label: 'Rename', onSelect: () => setRenaming(env) },
                      { label: 'Duplicate', onSelect: () => duplicateEnvironment(env.id) },
                      {
                        label: 'Delete',
                        danger: true,
                        onSelect: () => setConfirmDelete(env),
                      },
                    ]}
                  />
                </div>
              );
            })
          )}
        </div>
      </div>

      <div className="flex min-h-0 flex-col rounded-lg border border-line bg-panel">
        {active ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-2.5">
              <div className="min-w-0">
                <h3 className="truncate text-sm font-semibold text-fg">{active.name}</h3>
                <p className="text-xs text-fg-3">
                  Reference a variable anywhere in a request as <code className="font-mono text-fg-2">{'{{variable_name}}'}</code>. Dynamic values: <code className="font-mono text-fg-2">{'{{$timestamp}}'}</code>,{' '}
                  <code className="font-mono text-fg-2">{'{{$uuid}}'}</code>, <code className="font-mono text-fg-2">{'{{$randomInt}}'}</code>.
                </p>
              </div>
              <Button variant="secondary" size="sm" icon={<Plus className="h-3.5 w-3.5" aria-hidden />} onClick={() => addVariable(active.id)}>
                Add variable
              </Button>
            </div>
            <div className="min-h-0 flex-1 overflow-auto">
              <VariableTable env={active} />
            </div>
          </>
        ) : (
          <EmptyState
            icon={<VariableIcon />}
            title="No environment yet"
            description="Environments hold reusable variables. Switch between Development and Production without editing every request."
            actions={<Button variant="primary" size="sm" onClick={create}>Create environment</Button>}
          />
        )}
      </div>

      <PromptDialog
        open={renaming !== null}
        title="Rename environment"
        fields={[{ name: 'name', label: 'Name', value: renaming?.name ?? '', autoFocus: true }]}
        onClose={(values) => {
          if (values?.name && renaming) {
            useLibraryStore.getState().renameEnvironment(renaming.id, values.name.trim());
          }
          setRenaming(null);
        }}
      />

      {confirmDelete ? (
        <ConfirmDelete
          name={confirmDelete.name}
          onCancel={() => setConfirmDelete(null)}
          onConfirm={() => {
            removeEnvironment(confirmDelete.id);
            if (activeEnvironmentId === confirmDelete.id) setActiveEnvironment(null);
            toast.success(`Deleted "${confirmDelete.name}"`);
            setConfirmDelete(null);
          }}
        />
      ) : null}
    </div>
  );
}

function VariableIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M4 7c0-1.7 1.3-3 3-3 1.2 0 2.3.7 2.8 1.8L12 10l2.2-4.2C14.7 4.7 15.8 4 17 4c1.7 0 3 1.3 3 3" />
      <path d="M4 17c0 1.7 1.3 3 3 3 1.2 0 2.3-.7 2.8-1.8L12 14l2.2 4.2c.5 1.1 1.6 1.8 2.8 1.8 1.7 0 3-1.3 3-3" />
    </svg>
  );
}

function ConfirmDelete({ name, onCancel, onConfirm }: { name: string; onCancel: () => void; onConfirm: () => void }) {
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onCancel} aria-hidden />
      <div className="animate-scale-in relative w-full max-w-md rounded-xl border border-line bg-panel p-5 shadow-modal">
        <h2 className="text-base font-semibold text-fg">Delete environment?</h2>
        <p className="mt-2 text-sm text-fg-2">
          <span className="font-medium text-fg">{name}</span> and its variables will be removed. Requests that use its variables will stop resolving.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
          <Button variant="danger" onClick={onConfirm} autoFocus>
            Delete
          </Button>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------ Variable table ------------------------------ */

function VariableTable({ env }: { env: Environment }) {
  const updateVariable = useLibraryStore((s) => s.updateVariable);
  const addVariable = useLibraryStore((s) => s.addVariable);
  const removeVariable = useLibraryStore((s) => s.removeVariable);
  const toast = useToast();
  const [revealed, setRevealed] = useState<Set<string>>(new Set());

  const rows = env.variables;
  const last = rows[rows.length - 1];

  // Keep exactly one empty row at the end so there is always a place to type.
  // Reads the store directly so repeated effect runs (StrictMode) stay idempotent,
  // and prunes surplus empty rows that older data may contain.
  useEffect(() => {
    const current = useLibraryStore.getState().environments.find((e) => e.id === env.id)?.variables ?? [];
    let trailingEmpty = 0;
    for (let index = current.length - 1; index >= 0 && current[index].key === '' && current[index].value === ''; index -= 1) trailingEmpty += 1;
    if (trailingEmpty === 0) addVariable(env.id);
    for (let index = 1; index < trailingEmpty; index += 1) removeVariable(env.id, current[current.length - index].id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [env.id, last?.key, last?.value]);

  const update = (id: string, patch: Partial<EnvVariable>) => {
    updateVariable(env.id, id, patch);
    const row = rows.find((r) => r.id === id);
    if (row && id === last?.id && (patch.key !== undefined || patch.value !== undefined)) {
      const nextKey = patch.key ?? row.key;
      const nextValue = patch.value ?? row.value;
      if (nextKey !== '' || nextValue !== '') addVariable(env.id);
    }
  };

  const copyReference = async (key: string) => {
    if (!key) return;
    const ok = await copyToClipboard(`{{${key}}}`);
    if (ok) toast.success(`Copied {{${key}}}`);
  };

  const toggleReveal = (id: string) =>
    setRevealed((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <div className="p-3">
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_auto_auto_auto] items-center gap-2 px-1 pb-2 text-[11px] font-medium uppercase tracking-wide text-fg-3">
        <span>Variable</span>
        <span>Value</span>
        <span>Secret</span>
        <span>On</span>
        <span className="w-7" />
      </div>
      <div className="space-y-1.5">
        {rows.map((row) => {
          const hidden = row.secret && !revealed.has(row.id);
          return (
            <div key={row.id} className="group grid grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_auto_auto_auto] items-center gap-2">
              <div className="relative">
                <Input
                  value={row.key}
                  onChange={(event) => update(row.id, { key: event.target.value.replace(/\s+/g, '_') })}
                  placeholder="variable_name"
                  className="h-8 pr-7 font-mono text-[13px]"
                  aria-label="Variable name"
                  spellCheck={false}
                />
                {row.key ? (
                  <button
                    type="button"
                    onClick={() => copyReference(row.key)}
                    aria-label={`Copy reference to ${row.key}`}
                    data-tip={`Copy {{${row.key}}}`}
                    className="absolute right-1 top-1/2 -translate-y-1/2 rounded p-1 text-fg-3 opacity-0 hover:text-fg group-hover:opacity-100 focus:opacity-100"
                  >
                    <CopyIcon className="h-3 w-3" aria-hidden />
                  </button>
                ) : null}
              </div>
              <div className="relative">
                <Input
                  value={row.value}
                  onChange={(event) => update(row.id, { value: event.target.value })}
                  type={hidden ? 'password' : 'text'}
                  placeholder={row.secret ? '••••••••' : 'value'}
                  className="h-8 pr-8 font-mono text-[13px]"
                  aria-label="Variable value"
                  spellCheck={false}
                  autoComplete="off"
                />
                {row.secret ? (
                  <button type="button" onClick={() => toggleReveal(row.id)} aria-label={hidden ? 'Show value' : 'Hide value'} className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-1 text-fg-3 hover:text-fg">
                    {hidden ? <Eye className="h-3.5 w-3.5" aria-hidden /> : <EyeOff className="h-3.5 w-3.5" aria-hidden />}
                  </button>
                ) : null}
              </div>
              <input
                type="checkbox"
                checked={row.secret}
                onChange={(event) => update(row.id, { secret: event.target.checked })}
                aria-label="Secret value"
                data-tip="Secret: masked in the UI and excluded from exports"
                className="h-4 w-4 cursor-pointer accent-[var(--accent)]"
              />
              <Toggle checked={row.enabled} onChange={(v) => update(row.id, { enabled: v })} label="Toggle variable" />
              <Button variant="ghost" size="icon-sm" onClick={() => removeVariable(env.id, row.id)} aria-label="Remove variable" data-tip="Remove" className="text-fg-3 hover:text-danger hover:bg-danger-soft">
                <Trash2 className="h-3.5 w-3.5" aria-hidden />
              </Button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

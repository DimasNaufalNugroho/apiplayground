import { Plus, Trash2 } from 'lucide-react';
import type { KeyboardEvent } from 'react';
import type { KeyValueRow } from '@/types';
import { createRow } from '@/lib/ids';
import { Button } from './Button';
import { Input } from './Input';

export interface KeyValueTableProps {
  rows: KeyValueRow[];
  onChange: (rows: KeyValueRow[]) => void;
  keyPlaceholder?: string;
  valuePlaceholder?: string;
  addLabel?: string;
  /** Hides the description column. */
  compact?: boolean;
  /** Masks the value inputs (used for sensitive rows such as Authorization headers). */
  secret?: boolean;
  autoFocusLast?: boolean;
}

/**
 * Editor for key/value/description rows with an enable checkbox.
 * An empty row is appended automatically so the user can keep typing.
 */
export function KeyValueTable({
  rows,
  onChange,
  keyPlaceholder = 'Key',
  valuePlaceholder = 'Value',
  addLabel = 'Add row',
  compact = false,
  secret = false,
}: KeyValueTableProps) {
  const update = (id: string, patch: Partial<KeyValueRow>) => {
    let next = rows.map((row) => (row.id === id ? { ...row, ...patch } : row));
    next = ensureTrailing(next);
    onChange(next);
  };

  const remove = (id: string) => onChange(rows.filter((row) => row.id !== id));

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      const form = (event.currentTarget as HTMLInputElement).form;
      const inputs = Array.from(form?.querySelectorAll<HTMLInputElement>('input:not([type="checkbox"])') ?? []);
      const index = inputs.indexOf(event.currentTarget);
      inputs[index + 1]?.focus();
    }
  };

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-[auto_minmax(0,1fr)_minmax(0,1fr)_auto] items-center gap-2 px-1 text-[11px] font-medium uppercase tracking-wide text-fg-3 md:grid-cols-[auto_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
        <span className="w-4" />
        <span>Key</span>
        <span>Value</span>
        {!compact ? <span className="hidden md:block">Description</span> : null}
        <span className="w-7" />
      </div>
      <form onSubmit={(event) => event.preventDefault()} className="space-y-1.5">
        {rows.map((row) => (
          <div
            key={row.id}
            className="grid grid-cols-[auto_minmax(0,1fr)_minmax(0,1fr)_auto] items-center gap-2 md:grid-cols-[auto_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto]"
          >
            <input
              type="checkbox"
              checked={row.enabled}
              onChange={(event) => update(row.id, { enabled: event.target.checked })}
              className="h-4 w-4 cursor-pointer accent-[var(--accent)]"
              aria-label={`Enable ${row.key || 'row'}`}
              data-tip={row.enabled ? 'Disable' : 'Enable'}
            />
            <Input
              value={row.key}
              onChange={(event) => update(row.id, { key: event.target.value })}
              onKeyDown={onKeyDown}
              placeholder={keyPlaceholder}
              spellCheck={false}
              autoComplete="off"
              className={`h-8 text-[13px] ${!row.enabled ? 'opacity-60' : ''}`}
              aria-label="Key"
            />
            <Input
              value={row.value}
              onChange={(event) => update(row.id, { value: event.target.value })}
              onKeyDown={onKeyDown}
              placeholder={valuePlaceholder}
              type={secret ? 'password' : 'text'}
              spellCheck={false}
              autoComplete="off"
              className={`h-8 font-mono text-[13px] ${!row.enabled ? 'opacity-60' : ''}`}
              aria-label="Value"
            />
            {!compact ? (
              <Input
                value={row.description}
                onChange={(event) => update(row.id, { description: event.target.value })}
                onKeyDown={onKeyDown}
                placeholder="Description"
                autoComplete="off"
                className="hidden h-8 text-[13px] text-fg-2 md:block"
                aria-label="Description"
              />
            ) : null}
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => remove(row.id)}
              aria-label={`Remove ${row.key || 'row'}`}
              data-tip="Remove"
              className="text-fg-3 hover:text-danger hover:bg-danger-soft"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden />
            </Button>
          </div>
        ))}
      </form>
      <Button
        variant="ghost"
        size="xs"
        icon={<Plus className="h-3.5 w-3.5" aria-hidden />}
        onClick={() => onChange(ensureTrailing(rows))}
        className="text-accent hover:bg-accent-soft hover:text-accent"
      >
        {addLabel}
      </Button>
    </div>
  );
}

/** Keeps one empty row at the end so there is always somewhere to type. */
export function ensureTrailing(rows: KeyValueRow[]): KeyValueRow[] {
  const last = rows[rows.length - 1];
  if (!last || last.key !== '' || last.value !== '') return [...rows, createRow()];
  return rows;
}

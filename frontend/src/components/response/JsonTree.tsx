import { memo, useMemo, type ReactNode } from 'react';
import { ChevronRight, Copy } from 'lucide-react';
import { copyToClipboard } from '@/lib/transfer';

/**
 * Collapsible JSON tree with search highlighting.
 * Paths are joined with a control character so keys containing dots stay unambiguous.
 */

export const SEP = '\u0001';

export interface MatchInfo {
  /** Paths of leaf nodes whose key or value matches the search. */
  matches: Set<string>;
  /** Every container path that contains a match (used to force-expand while searching). */
  ancestors: Set<string>;
  count: number;
}

export function findMatches(data: unknown, search: string): MatchInfo {
  const matches = new Set<string>();
  const ancestors = new Set<string>();
  if (!search) return { matches, ancestors, count: 0 };
  const needle = search.toLowerCase();
  const walk = (value: unknown, path: string, parents: string[]) => {
    if (value !== null && typeof value === 'object') {
      for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
        const childPath = `${path}${SEP}${key}`;
        walk(child, childPath, [...parents, path]);
      }
      return;
    }
    const key = path.split(SEP).pop() ?? '';
    const text = typeof value === 'string' ? value : String(value);
    if (key.toLowerCase().includes(needle) || text.toLowerCase().includes(needle)) {
      matches.add(path);
      parents.forEach((p) => ancestors.add(p));
    }
  };
  walk(data, '', []);
  return { matches, ancestors, count: matches.size };
}

/** Paths of all objects/arrays, used by "Collapse all". */
export function containerPaths(data: unknown, path = ''): string[] {
  const result: string[] = [];
  if (data === null || typeof data !== 'object') return result;
  for (const [key, child] of Object.entries(data as Record<string, unknown>)) {
    const childPath = `${path}${SEP}${key}`;
    if (child !== null && typeof child === 'object') {
      result.push(childPath, ...containerPaths(child, childPath));
    }
  }
  return result;
}

function Highlight({ text, search }: { text: string; search: string }) {
  if (!search) return <>{text}</>;
  const parts = text.split(new RegExp(`(${search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi'));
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

function valueType(value: unknown): string {
  if (value === null) return 'text-violet-600 dark:text-violet-300';
  switch (typeof value) {
    case 'string':
      return 'text-emerald-700 dark:text-emerald-300';
    case 'number':
      return 'text-amber-700 dark:text-amber-300';
    case 'boolean':
      return 'text-violet-600 dark:text-violet-300';
    default:
      return 'text-fg';
  }
}

function stringifyLeaf(value: unknown): string {
  return typeof value === 'string' ? value : JSON.stringify(value);
}

function Row({ depth, children, highlight }: { depth: number; children: ReactNode; highlight?: boolean }) {
  return (
    <div
      className={`group flex items-baseline gap-1 rounded px-1 py-px font-mono text-[12.5px] leading-6 hover:bg-surface/70 ${highlight ? 'bg-warning-soft' : ''}`}
      style={{ paddingLeft: Math.max(4, depth * 14 + 4) }}
    >
      {children}
    </div>
  );
}

interface NodeProps {
  name: string | number | null;
  value: unknown;
  path: string;
  depth: number;
  isLast: boolean;
  collapsed: Set<string>;
  onToggle: (path: string) => void;
  search: string;
  matchInfo: MatchInfo;
}

const JsonNode = memo(function JsonNode({ name, value, path, depth, isLast, collapsed, onToggle, search, matchInfo }: NodeProps) {
  const keyLabel = name === null ? null : (
    <>
      <span className="text-sky-700 dark:text-sky-300">
        <Highlight text={typeof name === 'number' ? String(name) : JSON.stringify(name)} search={search} />
      </span>
      <span className="text-fg-3">: </span>
    </>
  );
  const comma = isLast ? null : <span className="text-fg-3">,</span>;
  const isContainer = value !== null && typeof value === 'object';
  const isMatch = matchInfo.matches.has(path);
  const hasMatch = matchInfo.ancestors.has(path);
  const isCollapsed = isContainer && collapsed.has(path) && !hasMatch;

  const copy = async (text: string) => {
    await copyToClipboard(text);
  };

  if (!isContainer) {
    const text = stringifyLeaf(value);
    return (
      <Row depth={depth} highlight={isMatch}>
        {keyLabel}
        {typeof value === 'string' ? <span className="text-fg-3">"</span> : null}
        <span className={valueType(value)}>
          <Highlight text={text} search={search} />
        </span>
        {typeof value === 'string' ? <span className="text-fg-3">"</span> : null}
        {comma}
        <button
          type="button"
          onClick={() => copy(text)}
          aria-label="Copy value"
          className="ml-1 hidden rounded p-0.5 text-fg-3 hover:bg-surface-2 hover:text-fg group-hover:block"
        >
          <Copy className="h-3 w-3" aria-hidden />
        </button>
      </Row>
    );
  }

  const entries = Object.entries(value as Record<string, unknown>);
  const isArray = Array.isArray(value);
  const open = isArray ? '[' : '{';
  const close = isArray ? ']' : '}';

  return (
    <>
      <Row depth={depth} highlight={isMatch}>
        <button
          type="button"
          onClick={() => onToggle(path)}
          aria-expanded={!isCollapsed}
          aria-label={isCollapsed ? 'Expand' : 'Collapse'}
          className="-ml-1 flex h-4 w-4 items-center justify-center rounded text-fg-3 hover:bg-surface-2 hover:text-fg"
        >
          <ChevronRight className={`h-3.5 w-3.5 transition-transform ${isCollapsed ? '' : 'rotate-90'}`} aria-hidden />
        </button>
        {keyLabel}
        {isCollapsed ? (
          <span className="text-fg-3">
            {open} <span className="italic">{entries.length === 0 ? '' : `${entries.length} ${isArray ? 'items' : 'keys'}`}</span> {close}
          </span>
        ) : (
          <span className="text-fg-3">{open}</span>
        )}
        {isCollapsed ? comma : null}
      </Row>
      {!isCollapsed ? (
        <>
          {entries.length === 0 ? null : (
            <div>
              {entries.map(([key, child], index) => (
                <JsonNode
                  key={key}
                  name={isArray ? Number(key) : key}
                  value={child}
                  path={`${path}${SEP}${key}`}
                  depth={depth + 1}
                  isLast={index === entries.length - 1}
                  collapsed={collapsed}
                  onToggle={onToggle}
                  search={search}
                  matchInfo={matchInfo}
                />
              ))}
            </div>
          )}
          <Row depth={depth}>
            <span className="text-fg-3">
              {close}
              {comma}
            </span>
          </Row>
        </>
      ) : null}
    </>
  );
});

export function JsonTree({
  data,
  collapsed,
  onToggle,
  search,
  matchInfo,
}: {
  data: unknown;
  collapsed: Set<string>;
  onToggle: (path: string) => void;
  search: string;
  matchInfo: MatchInfo;
}) {
  return (
    <div className="py-1">
      <JsonNode
        name={null}
        value={data}
        path=""
        depth={0}
        isLast
        collapsed={collapsed}
        onToggle={onToggle}
        search={search}
        matchInfo={matchInfo}
      />
    </div>
  );
}

export function useMatchInfo(data: unknown, search: string): MatchInfo {
  return useMemo(() => findMatches(data, search), [data, search]);
}

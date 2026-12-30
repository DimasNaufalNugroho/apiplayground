import type { ReactNode } from 'react';
import { classifyStatus, type HttpMethod } from '@/types';

const METHOD_STYLES: Record<HttpMethod, string> = {
  GET: 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/30',
  POST: 'text-amber-600 dark:text-amber-400 bg-amber-500/10 border-amber-500/30',
  PUT: 'text-sky-600 dark:text-sky-400 bg-sky-500/10 border-sky-500/30',
  PATCH: 'text-violet-600 dark:text-violet-400 bg-violet-500/10 border-violet-500/30',
  DELETE: 'text-red-600 dark:text-red-400 bg-red-500/10 border-red-500/30',
};

export function MethodBadge({ method, className = '' }: { method: HttpMethod; className?: string }) {
  return (
    <span
      className={`inline-flex items-center justify-center rounded-md border px-1.5 py-0.5 font-mono text-[11px] font-semibold tracking-wide ${METHOD_STYLES[method]} ${className}`}
    >
      {method}
    </span>
  );
}

const STATUS_STYLES: Record<string, string> = {
  success: 'text-success bg-success-soft',
  redirect: 'text-accent-2 bg-accent-2/10',
  'client-error': 'text-warning bg-warning-soft',
  'server-error': 'text-danger bg-danger-soft',
  error: 'text-danger bg-danger-soft',
  pending: 'text-fg-2 bg-surface',
};

export function StatusBadge({ status, error, className = '' }: { status?: number; error?: boolean; className?: string }) {
  const klass = classifyStatus(status, error);
  const label = error ? 'Error' : status === 0 ? 'Blocked' : status;
  return (
    <span
      className={`inline-flex items-center justify-center rounded-md px-2 py-0.5 font-mono text-xs font-semibold tabular-nums ${STATUS_STYLES[klass]} ${className}`}
    >
      {label}
    </span>
  );
}

export function StatusLabel({ status, error }: { status?: number; error?: boolean }) {
  const klass = classifyStatus(status, error);
  const labels: Record<string, string> = {
    success: 'Success',
    redirect: 'Redirect',
    'client-error': 'Client Error',
    'server-error': 'Server Error',
    error: 'Error',
    pending: 'Pending',
  };
  return <span className={`${STATUS_STYLES[klass].split(' ')[0]}`}>{labels[klass]}</span>;
}

export function Pill({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border border-line bg-surface px-2 py-0.5 text-[11px] font-medium text-fg-2 ${className}`}>
      {children}
    </span>
  );
}

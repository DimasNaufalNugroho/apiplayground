import { Braces, KeyRound, List, SlidersHorizontal } from 'lucide-react';
import type { ResponseTab } from '@/types';
import { Tabs, type TabItem } from '@/components/ui/Tabs';

export function requestTabItems(paramsCount: number, headersCount: number, authLabel: string): Array<TabItem<'params' | 'headers' | 'auth' | 'body'>> {
  const count = (n: number) => (n > 0 ? <span className="rounded-full bg-surface-2 px-1.5 text-[10px] tabular-nums text-fg-2">{n}</span> : null);
  return [
    { id: 'params', label: 'Params', icon: <List className="h-3.5 w-3.5" aria-hidden />, badge: count(paramsCount) },
    { id: 'headers', label: 'Headers', icon: <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden />, badge: count(headersCount) },
    { id: 'auth', label: 'Authorization', icon: <KeyRound className="h-3.5 w-3.5" aria-hidden />, badge: authLabel ? <span className="rounded-full bg-accent-soft px-1.5 text-[10px] text-accent">{authLabel}</span> : null },
    { id: 'body', label: 'Body', icon: <Braces className="h-3.5 w-3.5" aria-hidden /> },
  ];
}

export function responseTabItems(): Array<TabItem<ResponseTab>> {
  return [
    { id: 'pretty', label: 'Pretty' },
    { id: 'raw', label: 'Raw' },
    { id: 'preview', label: 'Preview' },
    { id: 'headers', label: 'Headers' },
  ];
}

export { Tabs };

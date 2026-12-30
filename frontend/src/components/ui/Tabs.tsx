import type { ReactNode } from 'react';

export interface TabItem<T extends string> {
  id: T;
  label: ReactNode;
  icon?: ReactNode;
  badge?: ReactNode;
}

export function Tabs<T extends string>({
  items,
  value,
  onChange,
  className = '',
  ariaLabel,
}: {
  items: Array<TabItem<T>>;
  value: T;
  onChange: (id: T) => void;
  className?: string;
  ariaLabel?: string;
}) {
  return (
    <div role="tablist" aria-label={ariaLabel} className={`flex items-center gap-0.5 overflow-x-auto border-b border-line ${className}`}>
      {items.map((item) => {
        const active = item.id === value;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.id)}
            className={`relative flex h-9 shrink-0 items-center gap-1.5 px-3 text-[13px] font-medium whitespace-nowrap transition-colors ${
              active ? 'text-fg' : 'text-fg-2 hover:text-fg'
            }`}
          >
            {item.icon}
            {item.label}
            {item.badge}
            {active ? <span className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-accent" aria-hidden /> : null}
          </button>
        );
      })}
    </div>
  );
}

import { Link } from 'react-router-dom';
import { APP_NAME } from '@/config';

export function LogoMark({ className = 'h-6 w-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <defs>
        <linearGradient id="logo-gradient" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#6366F1" />
          <stop offset="1" stopColor="#22D3EE" />
        </linearGradient>
      </defs>
      <rect x="6" y="6" width="52" height="52" rx="14" fill="url(#logo-gradient)" />
      <path d="M26 22 L16 32 L26 42 M38 22 L48 32 L38 42" fill="none" stroke="#0B1120" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <Link to="/" className="flex items-center gap-2 rounded-md focus:outline-none" aria-label={`${APP_NAME} home`}>
      <LogoMark />
      {!compact ? <span className="text-sm font-semibold tracking-tight text-fg">{APP_NAME}</span> : null}
    </Link>
  );
}

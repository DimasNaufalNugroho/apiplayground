import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { ArrowRight, GitBranch, Mail, Menu, X } from 'lucide-react';
import { APP_NAME, APP_TAGLINE, CONTACT_EMAIL, GITHUB_URL } from '@/config';
import { LogoMark } from './Logo';

const LINKS = [
  { to: '/', label: 'Home' },
  { to: '/#features', label: 'Features' },
  { to: '/docs', label: 'Documentation' },
  { to: '/playground', label: 'Playground' },
];

export function Navbar() {
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-40 border-b border-line/60 bg-canvas/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-6 px-4 sm:px-6">
        <Link to="/" className="flex items-center gap-2.5" aria-label={`${APP_NAME} home`}>
          <LogoMark />
          <span className="text-[15px] font-semibold tracking-tight text-fg">{APP_NAME}</span>
        </Link>
        <nav className="hidden items-center gap-1 md:flex" aria-label="Primary">
          {LINKS.map((link) =>
            link.to.startsWith('/#') ? (
              <a key={link.label} href={link.to} className="rounded-md px-3 py-1.5 text-sm text-fg-2 transition-colors hover:text-fg">
                {link.label}
              </a>
            ) : (
              <NavLink key={link.label} to={link.to} end={link.to === '/'} className={({ isActive }) => `rounded-md px-3 py-1.5 text-sm transition-colors ${isActive ? 'text-fg' : 'text-fg-2 hover:text-fg'}`}>
                {link.label}
              </NavLink>
            ),
          )}
          <a href={GITHUB_URL} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm text-fg-2 transition-colors hover:text-fg">
            <GitBranch className="h-4 w-4" aria-hidden />
            GitHub
          </a>
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <Link to="/playground" className="hidden h-9 items-center gap-1.5 rounded-lg bg-accent px-4 text-sm font-medium text-white shadow-sm transition-colors hover:bg-accent-strong sm:inline-flex">
            Launch Playground
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
          <button type="button" onClick={() => setOpen((o) => !o)} aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} className="rounded-md p-2 text-fg-2 hover:bg-surface hover:text-fg md:hidden">
            {open ? <X className="h-5 w-5" aria-hidden /> : <Menu className="h-5 w-5" aria-hidden />}
          </button>
        </div>
      </div>
      {open ? (
        <nav className="border-t border-line bg-panel px-4 py-3 md:hidden" aria-label="Mobile">
          <div className="flex flex-col gap-1">
            {LINKS.map((link) =>
              link.to.startsWith('/#') ? (
                <a key={link.label} href={link.to} onClick={() => setOpen(false)} className="rounded-md px-3 py-2 text-sm text-fg-2 hover:bg-surface hover:text-fg">
                  {link.label}
                </a>
              ) : (
                <NavLink key={link.label} to={link.to} end onClick={() => setOpen(false)} className="rounded-md px-3 py-2 text-sm text-fg-2 hover:bg-surface hover:text-fg">
                  {link.label}
                </NavLink>
              ),
            )}
            <a href={GITHUB_URL} target="_blank" rel="noreferrer" className="flex items-center gap-2 rounded-md px-3 py-2 text-sm text-fg-2 hover:bg-surface hover:text-fg">
              <GitBranch className="h-4 w-4" aria-hidden /> GitHub
            </a>
            <Link to="/playground" onClick={() => setOpen(false)} className="mt-2 flex h-10 items-center justify-center gap-2 rounded-lg bg-accent text-sm font-medium text-white">
              Launch Playground <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
        </nav>
      ) : null}
    </header>
  );
}

export function Footer() {
  const year = new Date().getFullYear();
  return (
    <footer className="border-t border-line bg-panel-2">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <div className="flex items-center gap-2.5">
            <LogoMark />
            <span className="text-[15px] font-semibold text-fg">{APP_NAME}</span>
          </div>
          <p className="mt-3 max-w-sm text-sm leading-relaxed text-fg-2">
            A fast, privacy-friendly REST API testing workspace that runs entirely in your browser. Build requests, debug responses and organise your APIs — no sign-up required.
          </p>
          <p className="mt-3 font-mono text-xs text-fg-3">{APP_TAGLINE}</p>
        </div>
        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wide text-fg-3">About</h4>
          <ul className="mt-3 space-y-2 text-sm">
            <li><a href="/#features" className="text-fg-2 hover:text-fg">Features</a></li>
            <li><a href="/#how-it-works" className="text-fg-2 hover:text-fg">How it works</a></li>
            <li><Link to="/docs" className="text-fg-2 hover:text-fg">Documentation</Link></li>
          </ul>
        </div>
        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wide text-fg-3">Resources</h4>
          <ul className="mt-3 space-y-2 text-sm">
            <li><a href={GITHUB_URL} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-fg-2 hover:text-fg"><GitBranch className="h-3.5 w-3.5" aria-hidden /> GitHub</a></li>
            <li><Link to="/docs#shortcuts" className="text-fg-2 hover:text-fg">Keyboard shortcuts</Link></li>
            <li><Link to="/docs#cors" className="text-fg-2 hover:text-fg">CORS &amp; proxies</Link></li>
          </ul>
        </div>
        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wide text-fg-3">Contact</h4>
          <ul className="mt-3 space-y-2 text-sm">
            <li><a href={`mailto:${CONTACT_EMAIL}`} className="inline-flex items-center gap-1.5 text-fg-2 hover:text-fg"><Mail className="h-3.5 w-3.5" aria-hidden /> {CONTACT_EMAIL}</a></li>
            <li><Link to="/playground" className="text-fg-2 hover:text-fg">Open the playground</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-line">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-2 px-4 py-4 text-xs text-fg-3 sm:flex-row sm:px-6">
          <p>© {year} {APP_NAME}. Released under the MIT License.</p>
          <p>Built with React, TypeScript, Tailwind CSS and PHP.</p>
        </div>
      </div>
    </footer>
  );
}

import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Braces,
  Clock3,
  Code2,
  FolderTree,
  History,
  KeyRound,
  ListChecks,
  Send,
  Settings2,
  TableProperties,
  Terminal,
  Zap,
} from 'lucide-react';
import { APP_TAGLINE } from '@/config';
import type { HttpMethod } from '@/types';

/* ---------------------------------- Hero ---------------------------------- */

function HeroMock() {
  return (
    <div className="dark relative text-fg" aria-hidden>
      <div className="absolute -inset-6 rounded-[32px] bg-accent/10 blur-3xl" />
      <div className="relative overflow-hidden rounded-xl border border-line bg-panel shadow-modal">
        <div className="flex items-center gap-2 border-b border-line bg-panel-2 px-4 py-2.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
          <span className="ml-3 text-xs text-fg-3">api-playground · request</span>
        </div>
        <div className="grid grid-cols-[180px_minmax(0,1fr)]">
          <div className="hidden border-r border-line bg-panel-2 p-3 sm:block">
            <div className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-fg-3">Collections</div>
            {['Authentication API', 'User Management API', 'Product API', 'Payment API', 'Testing API'].map((name, index) => (
              <div key={name} className={`mb-1 truncate rounded px-2 py-1 text-[11px] ${index === 1 ? 'bg-accent-soft text-accent' : 'text-fg-2'}`}>
                {name}
              </div>
            ))}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 border-b border-line p-3">
              <span className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-1 font-mono text-[11px] font-semibold text-emerald-400">GET</span>
              <span className="min-w-0 flex-1 truncate rounded-md border border-line bg-panel-2 px-2 py-1 font-mono text-[11px] text-fg">https://api.example.com/v1/users/1</span>
              <span className="flex items-center gap-1 rounded-md bg-accent px-2.5 py-1 text-[11px] font-medium text-white">
                <Send className="h-3 w-3" /> Send
              </span>
            </div>
            <div className="flex gap-3 border-b border-line px-3 py-1.5 text-[11px] text-fg-3">
              <span className="border-b-2 border-accent pb-1 text-fg">Params</span>
              <span>Headers</span>
              <span>Authorization</span>
              <span>Body</span>
            </div>
            <div className="flex items-center gap-3 border-b border-line bg-panel-2 px-3 py-1.5 text-[10px]">
              <span className="rounded bg-success-soft px-1.5 py-0.5 font-mono font-semibold text-success">200 OK</span>
              <span className="text-fg-2">142 ms</span>
              <span className="text-fg-2">2.1 KB</span>
              <span className="ml-auto flex gap-2 text-fg-3"><span className="text-fg">Pretty</span><span>Raw</span><span>Preview</span><span>Headers</span></span>
            </div>
            <pre className="overflow-hidden p-3 font-mono text-[11px] leading-5">
              <span className="text-fg-3">{'{'}</span>{'\n'}
              {'  '}<span className="text-sky-300">"id"</span><span className="text-fg-3">: </span><span className="text-amber-300">1</span><span className="text-fg-3">,</span>{'\n'}
              {'  '}<span className="text-sky-300">"name"</span><span className="text-fg-3">: </span><span className="text-emerald-300">"Leanne Graham"</span><span className="text-fg-3">,</span>{'\n'}
              {'  '}<span className="text-sky-300">"email"</span><span className="text-fg-3">: </span><span className="text-emerald-300">"leanne@april.biz"</span><span className="text-fg-3">,</span>{'\n'}
              {'  '}<span className="text-sky-300">"address"</span><span className="text-fg-3">: {'{'}</span>{'\n'}
              {'    '}<span className="text-sky-300">"city"</span><span className="text-fg-3">: </span><span className="text-emerald-300">"Gwenborough"</span><span className="text-fg-3">,</span>{'\n'}
              {'    '}<span className="text-sky-300">"geo"</span><span className="text-fg-3">: </span><span className="text-violet-300">{'{ … }'}</span>{'\n'}
              {'   '}<span className="text-fg-3">{'}'}</span>{'\n'}
              <span className="text-fg-3">{'}'}</span>
            </pre>
          </div>
        </div>
      </div>
      <div className="absolute -bottom-5 -left-4 hidden items-center gap-3 rounded-lg border border-line bg-panel px-4 py-3 shadow-modal md:flex">
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-success-soft text-success">
          <Zap className="h-4 w-4" />
        </span>
        <div>
          <div className="text-xs font-semibold text-fg">Request completed</div>
          <div className="font-mono text-[11px] text-fg-3">200 · 142 ms · 2.1 KB</div>
        </div>
      </div>
    </div>
  );
}

export function Hero() {
  return (
    <section id="home" className="relative overflow-hidden">
      <div className="bg-grid pointer-events-none absolute inset-0" aria-hidden />
      <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 md:py-24 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div className="animate-slide-up">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-accent/30 bg-accent-soft px-3 py-1 text-xs font-medium text-accent">
            <Terminal className="h-3.5 w-3.5" aria-hidden /> Developer tool · runs in your browser
          </span>
          <h1 className="mt-5 text-4xl font-extrabold leading-[1.1] tracking-tight text-fg sm:text-5xl lg:text-[56px]">
            Your API Testing Workspace, <span className="bg-gradient-to-r from-accent to-accent-2 bg-clip-text text-transparent">Right in Your Browser.</span>
          </h1>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-fg-2 sm:text-lg">
            Build and send REST requests, configure headers, authorization and bodies, inspect every response in detail, and organise your work into collections — without installing anything.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link to="/playground" className="inline-flex h-11 items-center gap-2 rounded-lg bg-accent px-6 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-accent-strong">
              Start Testing <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
            <a href="#features" className="inline-flex h-11 items-center gap-2 rounded-lg border border-line-strong bg-panel px-6 text-sm font-semibold text-fg transition-colors hover:bg-surface">
              Explore Features
            </a>
          </div>
          <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-xs text-fg-3">
            <li className="flex items-center gap-1.5"><ListChecks className="h-3.5 w-3.5 text-success" aria-hidden /> GET · POST · PUT · PATCH · DELETE</li>
            <li className="flex items-center gap-1.5"><KeyRound className="h-3.5 w-3.5 text-accent-2" aria-hidden /> Bearer · Basic · API Key auth</li>
            <li className="flex items-center gap-1.5"><Braces className="h-3.5 w-3.5 text-warning" aria-hidden /> JSON tree, formatter &amp; validator</li>
          </ul>
        </div>
        <div className="animate-slide-up [animation-delay:120ms] pb-6 pl-2">
          <HeroMock />
        </div>
      </div>
    </section>
  );
}

/* -------------------------------- Features -------------------------------- */

const FEATURES = [
  { icon: Send, title: 'HTTP Request Builder', description: 'Pick a method, type a URL and send. Params, headers and bodies are validated before anything leaves the browser.' },
  { icon: TableProperties, title: 'Response Viewer', description: 'Status, timing, size, headers and body — as a collapsible JSON tree, raw text, safe HTML preview or header table.' },
  { icon: KeyRound, title: 'Authorization Manager', description: 'Bearer tokens, Basic auth and API keys with sensible defaults: credentials are never stored unless you say so.' },
  { icon: FolderTree, title: 'Request Collections', description: 'Group requests by API, duplicate, move and share them. Import and export collections as JSON.' },
  { icon: History, title: 'API History', description: 'Every request is logged with method, URL, status and timing. Re-open any of them with one click.' },
  { icon: Braces, title: 'JSON Formatter', description: 'Format, minify and validate JSON with precise line and column errors, plus UUID, Base64, JWT and timestamp tools.' },
];

export function Features() {
  return (
    <section id="features" className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
      <div className="mx-auto max-w-2xl text-center">
        <span className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">Features</span>
        <h2 className="mt-3 text-3xl font-bold tracking-tight text-fg sm:text-4xl">Everything you need to debug an API</h2>
        <p className="mt-4 text-base text-fg-2">A focused toolset that stays out of your way, modelled on the workflows of Postman and Insomnia.</p>
      </div>
      <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map((feature) => (
          <article key={feature.title} className="group rounded-xl border border-line bg-panel p-6 transition-all hover:-translate-y-0.5 hover:border-accent/50 hover:shadow-panel">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-accent-soft text-accent">
              <feature.icon className="h-5 w-5" aria-hidden />
            </span>
            <h3 className="mt-4 text-base font-semibold text-fg">{feature.title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-fg-2">{feature.description}</p>
          </article>
        ))}
      </div>
    </section>
  );
}

/* ------------------------------- How it works ------------------------------- */

const STEPS = [
  { icon: Terminal, title: 'Enter API Endpoint', description: 'Paste any http(s) URL or reference an environment variable such as {{base_url}}/users.' },
  { icon: Settings2, title: 'Configure HTTP Request', description: 'Add query params, headers, authorization and a JSON, text or form-encoded body.' },
  { icon: Send, title: 'Send Request', description: 'Hit Send or press Ctrl+Enter. Timeouts, redirects and cancellation are handled for you.' },
  { icon: Code2, title: 'Analyze Response', description: 'Inspect status, headers, timing and a searchable, collapsible body — then save it to a collection.' },
];

export function HowItWorks() {
  return (
    <section id="how-it-works" className="border-y border-line bg-panel-2/60">
      <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <span className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">How it works</span>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-fg sm:text-4xl">From endpoint to insight in four steps</h2>
        </div>
        <ol className="mt-12 grid gap-6 md:grid-cols-4">
          {STEPS.map((step, index) => (
            <li key={step.title} className="relative rounded-xl border border-line bg-panel p-6">
              <div className="flex items-center justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent-soft text-accent">
                  <step.icon className="h-5 w-5" aria-hidden />
                </span>
                <span className="font-mono text-3xl font-bold text-line-strong">0{index + 1}</span>
              </div>
              <h3 className="mt-4 text-base font-semibold text-fg">{step.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-fg-2">{step.description}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* --------------------------------- Methods --------------------------------- */

const METHODS: Array<{ method: HttpMethod; purpose: string; example: string; className: string }> = [
  { method: 'GET', purpose: 'Read a resource without changing it.', example: 'GET /users/1', className: 'text-emerald-600 dark:text-emerald-400 border-emerald-500/30 bg-emerald-500/10' },
  { method: 'POST', purpose: 'Create a new resource with a request body.', example: 'POST /users', className: 'text-amber-600 dark:text-amber-400 border-amber-500/30 bg-amber-500/10' },
  { method: 'PUT', purpose: 'Replace a resource completely.', example: 'PUT /users/1', className: 'text-sky-600 dark:text-sky-400 border-sky-500/30 bg-sky-500/10' },
  { method: 'PATCH', purpose: 'Apply a partial update to a resource.', example: 'PATCH /users/1', className: 'text-violet-600 dark:text-violet-400 border-violet-500/30 bg-violet-500/10' },
  { method: 'DELETE', purpose: 'Remove a resource.', example: 'DELETE /users/1', className: 'text-red-600 dark:text-red-400 border-red-500/30 bg-red-500/10' },
];

export function Methods() {
  return (
    <section id="methods" className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
      <div className="mx-auto max-w-2xl text-center">
        <span className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">Supported HTTP methods</span>
        <h2 className="mt-3 text-3xl font-bold tracking-tight text-fg sm:text-4xl">All the verbs your REST API speaks</h2>
        <p className="mt-4 text-base text-fg-2">Each method gets a consistent colour across the builder, history and collections so you can read a request at a glance.</p>
      </div>
      <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {METHODS.map((item) => (
          <div key={item.method} className="rounded-xl border border-line bg-panel p-5">
            <span className={`inline-flex rounded-md border px-2 py-0.5 font-mono text-xs font-semibold ${item.className}`}>{item.method}</span>
            <p className="mt-3 text-sm leading-relaxed text-fg-2">{item.purpose}</p>
            <code className="mt-3 block rounded-md bg-surface px-2 py-1 font-mono text-xs text-fg">{item.example}</code>
          </div>
        ))}
      </div>
      <div className="mt-16 flex flex-col items-center justify-between gap-6 rounded-2xl border border-line bg-panel p-8 sm:flex-row sm:p-10">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-fg">{APP_TAGLINE}</h2>
          <p className="mt-2 max-w-xl text-sm text-fg-2">Open the playground with sample collections pre-loaded and send your first request in seconds.</p>
        </div>
        <Link to="/playground" className="inline-flex h-11 shrink-0 items-center gap-2 rounded-lg bg-accent px-6 text-sm font-semibold text-white hover:bg-accent-strong">
          Launch Playground <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      </div>
      <div className="mt-12 grid gap-4 sm:grid-cols-3">
        {[
          { icon: Clock3, title: '30-second default timeout', text: 'Adjust it per request or in settings.' },
          { icon: Zap, title: 'Keyboard first', text: 'Ctrl+Enter sends, Ctrl+S saves, Ctrl+L focuses the URL.' },
          { icon: KeyRound, title: 'Private by design', text: 'Tokens never reach history and are only stored on opt-in.' },
        ].map((item) => (
          <div key={item.title} className="flex items-start gap-3 rounded-xl border border-line bg-panel-2 p-4">
            <item.icon className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden />
            <div>
              <div className="text-sm font-semibold text-fg">{item.title}</div>
              <div className="text-xs text-fg-2">{item.text}</div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

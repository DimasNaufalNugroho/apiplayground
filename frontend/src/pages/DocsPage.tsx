import { Link } from 'react-router-dom';
import { Footer, Navbar } from '@/components/layout/PublicLayout';
import { useTheme } from '@/hooks/useTheme';

const SECTIONS = [
  { id: 'getting-started', title: 'Getting started' },
  { id: 'requests', title: 'Building requests' },
  { id: 'environments', title: 'Environments & variables' },
  { id: 'collections', title: 'Collections & saved requests' },
  { id: 'history', title: 'History' },
  { id: 'shortcuts', title: 'Keyboard shortcuts' },
  { id: 'cors', title: 'CORS, proxies & errors' },
  { id: 'privacy', title: 'Privacy & security' },
  { id: 'import-export', title: 'Import & export' },
  { id: 'tools', title: 'Developer tools' },
  { id: 'backend', title: 'Bundled PHP backend' },
];

function Code({ children }: { children: string }) {
  return (
    <pre className="overflow-x-auto rounded-lg border border-line bg-panel-2 p-3 font-mono text-[12.5px] leading-6 text-fg">
      <code>{children}</code>
    </pre>
  );
}

function P({ children }: { children: React.ReactNode }) {
  return <p className="mt-3 text-sm leading-relaxed text-fg-2">{children}</p>;
}

export default function DocsPage() {
  useTheme();
  return (
    <div className="flex min-h-dvh flex-col">
      <Navbar />
      <main className="mx-auto flex w-full max-w-7xl flex-1 gap-10 px-4 py-10 sm:px-6">
        <aside className="hidden w-56 shrink-0 lg:block">
          <nav className="sticky top-24 space-y-0.5" aria-label="Documentation sections">
            <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-fg-3">Documentation</div>
            {SECTIONS.map((section) => (
              <a key={section.id} href={`#${section.id}`} className="block rounded-md px-3 py-1.5 text-[13px] text-fg-2 hover:bg-surface hover:text-fg">
                {section.title}
              </a>
            ))}
          </nav>
        </aside>
        <article className="min-w-0 max-w-3xl flex-1">
          <h1 className="text-3xl font-bold tracking-tight text-fg">Documentation</h1>
          <P>Everything you need to test REST APIs with API Playground — from your first request to environment variables, CORS troubleshooting and the optional PHP proxy.</P>

          <section id="getting-started" className="mt-10 scroll-mt-24">
            <h2 className="text-xl font-semibold text-fg">Getting started</h2>
            <P>Open the <Link to="/playground" className="text-accent hover:underline">Playground</Link>. On first launch it comes with five sample collections (Authentication, User Management, Product, Payment and Testing APIs) and three environments, so you can press <kbd className="rounded border border-line bg-surface px-1.5 font-mono text-[11px]">Ctrl</kbd> + <kbd className="rounded border border-line bg-surface px-1.5 font-mono text-[11px]">Enter</kbd> right away.</P>
            <P>All data stays in your browser: collections, requests, environments and history live in IndexedDB, while settings and the current draft are kept in LocalStorage. Nothing is sent anywhere except the requests you make yourself.</P>
            <h3 className="mt-6 text-base font-semibold text-fg">Run it locally</h3>
            <Code>{`cd frontend
npm install
npm run dev        # http://localhost:5173

# optional sample API + CORS proxy (PHP 8.1+)
cd ../backend
php -S 127.0.0.1:8080 -t public public/index.php`}</Code>
          </section>

          <section id="requests" className="mt-10 scroll-mt-24">
            <h2 className="text-xl font-semibold text-fg">Building requests</h2>
            <P>Choose a method (GET, POST, PUT, PATCH or DELETE), enter the URL and press <strong className="text-fg">Send</strong>. The toolbar also lets you set a per-request timeout and switch the active environment.</P>
            <h3 className="mt-6 text-base font-semibold text-fg">Params</h3>
            <P>Query parameters are kept in sync with the URL in both directions: type <code className="font-mono text-fg">?limit=5</code> in the URL and a row appears; edit the row and the URL follows. Disable a row with its checkbox instead of deleting it. Use <code className="font-mono text-fg">{'{{variable}}'}</code> anywhere.</P>
            <h3 className="mt-6 text-base font-semibold text-fg">Headers</h3>
            <P>Any header is allowed, except the ones browsers reserve for themselves (User-Agent, Origin, Referer, Cookie, Host and a few others). Restricted headers are listed in the request notes and are skipped when sending.</P>
            <h3 className="mt-6 text-base font-semibold text-fg">Authorization</h3>
            <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-fg-2">
              <li><strong className="text-fg">Bearer Token</strong> — sends <code className="font-mono">Authorization: Bearer &lt;token&gt;</code>.</li>
              <li><strong className="text-fg">Basic Auth</strong> — sends a Base64-encoded <code className="font-mono">Authorization: Basic</code> header (UTF-8 safe).</li>
              <li><strong className="text-fg">API Key</strong> — sends a key/value pair in a header (default <code className="font-mono">X-API-Key</code>) or as a query parameter.</li>
            </ul>
            <P>Credentials are <strong className="text-fg">not</strong> stored unless you tick "Save credentials with this request". Without that flag, saved requests keep the authorization type but blank the secrets, and history never stores them at all.</P>
            <h3 className="mt-6 text-base font-semibold text-fg">Body</h3>
            <P>Choose None, JSON, Text or Form URL Encoded. The JSON editor highlights syntax and reports the exact line and column of validation errors; invalid JSON is still sent as typed. Browsers cannot send a body with GET requests — the builder tells you when a body would be dropped.</P>
          </section>

          <section id="environments" className="mt-10 scroll-mt-24">
            <h2 className="text-xl font-semibold text-fg">Environments &amp; variables</h2>
            <P>Environments hold key/value pairs. Reference them with double braces and they are resolved right before the request is sent — in the URL, params, headers and body.</P>
            <Code>{`Development   base_url = https://api.example.com          api_version = v1
Production    base_url = https://production.example.com api_version = v2

GET {{base_url}}/{{api_version}}/users   →   https://api.example.com/v1/users`}</Code>
            <P>Built-in dynamic variables: <code className="font-mono text-fg">{'{{$timestamp}}'}</code> (Unix seconds), <code className="font-mono text-fg">{'{{$isoTimestamp}}'}</code>, <code className="font-mono text-fg">{'{{$uuid}}'}</code> and <code className="font-mono text-fg">{'{{$randomInt}}'}</code>. Undefined variables are highlighted under the URL bar, and the request is blocked with a clear message if any remain unresolved.</P>
            <P>Mark a value as <strong className="text-fg">secret</strong> to mask it in the interface and exclude it from exports. Switch the active environment from the sidebar, the request toolbar or the environment panel.</P>
          </section>

          <section id="collections" className="mt-10 scroll-mt-24">
            <h2 className="text-xl font-semibold text-fg">Collections &amp; saved requests</h2>
            <P>Press <strong className="text-fg">Save</strong> (or <kbd className="rounded border border-line bg-surface px-1.5 font-mono text-[11px]">Ctrl</kbd> + <kbd className="rounded border border-line bg-surface px-1.5 font-mono text-[11px]">S</kbd>) to store the current request. The first time you save, choose a name and a collection; afterwards the same shortcut updates the request in place.</P>
            <P>Each collection and request has a <span className="font-mono text-fg">⋯</span> menu: rename, duplicate, move, delete and export. Deleting a collection removes its requests too and always asks for confirmation.</P>
          </section>

          <section id="history" className="mt-10 scroll-mt-24">
            <h2 className="text-xl font-semibold text-fg">History</h2>
            <P>Every request is logged with its method, URL, status code, response time, size and timestamp. Filter by method, search by URL, open an entry to reload its configuration, delete single entries or clear everything. History stores the request configuration <em>without</em> credentials, so you may need to re-enter tokens after reopening an entry.</P>
          </section>

          <section id="shortcuts" className="mt-10 scroll-mt-24">
            <h2 className="text-xl font-semibold text-fg">Keyboard shortcuts</h2>
            <div className="mt-3 overflow-hidden rounded-lg border border-line">
              <table className="w-full text-sm">
                <tbody className="divide-y divide-line">
                  {[
                    ['Ctrl / ⌘ + Enter', 'Send the current request'],
                    ['Ctrl / ⌘ + S', 'Save the current request'],
                    ['Ctrl / ⌘ + L', 'Focus the URL field'],
                    ['Tab', 'Move to the next field in key/value tables'],
                  ].map(([keys, action]) => (
                    <tr key={keys}>
                      <td className="w-48 px-4 py-2 font-mono text-[12.5px] text-fg">{keys}</td>
                      <td className="px-4 py-2 text-fg-2">{action}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section id="cors" className="mt-10 scroll-mt-24">
            <h2 className="text-xl font-semibold text-fg">CORS, proxies &amp; error handling</h2>
            <P>Requests are sent directly from your browser with <code className="font-mono text-fg">fetch</code>. That is fast and private, but it means the browser's <strong className="text-fg">same-origin policy</strong> applies: the target API must answer with CORS headers such as <code className="font-mono">Access-Control-Allow-Origin</code>. When it does not, the browser blocks the response and reports a generic network error — API Playground turns that into an explanatory message with the most likely causes.</P>
            <P>For the same reason a browser only exposes <a className="text-accent hover:underline" href="https://developer.mozilla.org/en-US/docs/Glossary/CORS-safelisted_response_header" target="_blank" rel="noreferrer">CORS-safelisted response headers</a> to JavaScript (Cache-Control, Content-Language, Content-Length, Content-Type, Expires, Last-Modified and Pragma). Other headers — rate limits, request IDs and so on — are only visible when the server sends <code className="font-mono">Access-Control-Expose-Headers</code>. The Headers tab shows a note whenever this applies.</P>
            <h3 className="mt-6 text-base font-semibold text-fg">Using the proxy</h3>
            <P>For APIs without CORS support, enable <strong className="text-fg">Settings → Route requests through a proxy</strong> and point it at the bundled PHP backend. The proxy forwards the request server-side and returns every response header. It only contacts hosts on its allowlist (<code className="font-mono">PROXY_ALLOWED_HOSTS</code>), refuses private IP ranges to prevent SSRF, never follows redirects and caps responses at 5 MB.</P>
            <Code>{`# backend/.env
PROXY_ALLOWED_HOSTS=jsonplaceholder.typicode.com,dummyjson.com,api.github.com,api.example.com`}</Code>
            <P>Other errors are reported explicitly: invalid URLs, unresolved variables, timeouts (default 30 s, configurable), cancelled requests, responses truncated at the size limit and headers the browser refuses to set.</P>
          </section>

          <section id="privacy" className="mt-10 scroll-mt-24">
            <h2 className="text-xl font-semibold text-fg">Privacy &amp; security</h2>
            <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-fg-2">
              <li>Tokens, passwords and API keys are never written to storage unless you opt in when saving a request.</li>
              <li>History strips the <code className="font-mono">Authorization</code> header and any header whose name looks sensitive (token, secret, key, cookie…).</li>
              <li>Response HTML is previewed inside a sandboxed iframe with scripts disabled and a restrictive Content-Security-Policy — response JavaScript never runs in the app.</li>
              <li>Only <code className="font-mono">http</code> and <code className="font-mono">https</code> URLs are accepted; request bodies are capped in the viewer to keep large responses responsive.</li>
              <li>Exported collections and backups never contain secrets.</li>
            </ul>
          </section>

          <section id="import-export" className="mt-10 scroll-mt-24">
            <h2 className="text-xl font-semibold text-fg">Import &amp; export</h2>
            <P>Collections can be exported as JSON from their menu and imported again with the <strong className="text-fg">Import</strong> button in the sidebar. The file is validated field by field before anything is stored; unsupported values are reported and the import is rejected. Settings → Data offers a full backup of all collections, requests and environments.</P>
            <Code>{`{
  "format": "api-playground.collection",
  "version": 1,
  "name": "User Management API",
  "requests": [
    { "name": "Get User", "description": "", "config": { "method": "GET", "url": "https://...", "params": [], "headers": [] } }
  ]
}`}</Code>
          </section>

          <section id="tools" className="mt-10 scroll-mt-24">
            <h2 className="text-xl font-semibold text-fg">Developer tools</h2>
            <P>The Developer Tools panel bundles everyday helpers: a JSON formatter and validator, a UUID generator, Base64 encode/decode (UTF-8 aware), URL encode/decode, a JWT decoder (decodes only — it never verifies signatures), JSON → Table with CSV export, and a Unix timestamp converter.</P>
          </section>

          <section id="backend" className="mt-10 scroll-mt-24">
            <h2 className="text-xl font-semibold text-fg">Bundled PHP backend</h2>
            <P>The <code className="font-mono text-fg">backend/</code> folder contains a small PHP 8 REST API you can use as a test target and as the CORS proxy. It provides <code className="font-mono text-fg">/api/health</code>, <code className="font-mono text-fg">/api/echo</code>, <code className="font-mono text-fg">/api/status/{'{code}'}</code>, <code className="font-mono text-fg">/api/delay/{'{seconds}'}</code>, authentication (<code className="font-mono text-fg">/api/auth/login</code> with <code className="font-mono text-fg">admin@api-playground.dev</code> / <code className="font-mono text-fg">password123</code>), users, products, payments and the proxy endpoint. See <code className="font-mono text-fg">backend/README.md</code> for the full reference and deployment notes — Vercel does not run plain PHP, so host the backend on any PHP hosting and the frontend on Vercel.</P>
          </section>

          <div className="mt-14 rounded-xl border border-line bg-panel p-6 text-center">
            <h2 className="text-lg font-semibold text-fg">Ready to try it?</h2>
            <p className="mt-1 text-sm text-fg-2">The playground opens with sample requests you can send immediately.</p>
            <Link to="/playground" className="mt-4 inline-flex h-10 items-center gap-2 rounded-lg bg-accent px-5 text-sm font-semibold text-white hover:bg-accent-strong">
              Open the Playground
            </Link>
          </div>
        </article>
      </main>
      <Footer />
    </div>
  );
}

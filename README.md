# API Playground

**Test APIs. Debug Faster. Build Better.**

API Playground adalah platform pengujian REST API berbasis web — terinspirasi oleh Postman dan Insomnia — yang berjalan sepenuhnya di browser. Buat dan kirim HTTP request (GET, POST, PUT, PATCH, DELETE), atur params, headers, authorization dan body, lalu analisis response secara detail. Semua data tersimpan secara lokal di browser, tanpa akun dan tanpa server wajib.

```
api-playground/
├── frontend/   React 19 + Vite 8 + TypeScript + Tailwind CSS 4 (deploy ke Vercel)
└── backend/    PHP 8.1+ REST API: sample API + CORS proxy dengan allowlist (opsional)
```

---

## Fitur

| Area | Yang tersedia |
| --- | --- |
| **HTTP Request Builder** | Pilihan method, URL dengan auto-complete variabel, tombol Send / Save / Clear, timeout per request, status pengiriman dengan timer |
| **Params** | Key / Value / Description, enable/disable, dua arah sinkron dengan URL |
| **Headers** | Key / Value / Description, enable/disable, quick-add, deteksi header yang diblokir browser |
| **Authorization** | No Auth, Bearer Token, Basic Auth, API Key (header atau query). Kredensial **tidak disimpan** kecuali Anda mencentang opsi |
| **Body** | None, JSON (editor CodeMirror + validasi baris/kolom), Text, Form URL Encoded |
| **Response Viewer** | Status berwarna, status text, waktu, ukuran, header, body. Tab Pretty (JSON tree collapse/expand), Raw, Preview (HTML dalam sandbox aman, gambar), Headers. Search, copy, download |
| **Collections** | Buat, rename, hapus (dengan konfirmasi), tambah / edit / duplikat / pindah / hapus request |
| **History** | Method, URL, status, waktu, ukuran, timestamp. Filter method, pencarian, buka ulang, hapus satu, hapus semua |
| **Environment** | Buat / edit / hapus / duplikat environment, tambah / edit / hapus variabel, variabel rahasia (masked), switch environment, variabel dinamis `{{$timestamp}}`, `{{$uuid}}` |
| **JSON Formatter** | Format, minify, validasi (posisi error baris & kolom), copy, clear |
| **Developer Tools** | UUID, Base64, URL encode/decode, JWT decoder, JSON → Table (+CSV), Timestamp converter |
| **Import / Export** | Export & import collection JSON dengan validasi skema, backup lengkap |
| **Lainnya** | Dark mode (default) & light mode, keyboard shortcut, responsif desktop → smartphone |

Keyboard shortcut: `Ctrl/⌘ + Enter` kirim request · `Ctrl/⌘ + S` simpan request · `Ctrl/⌘ + L` fokus ke URL.

---

## Persyaratan

- **Frontend:** Node.js 20.19+ (atau 22.12+) dan npm.
- **Backend (opsional):** PHP 8.1+ dengan ekstensi `json` (selalu ada) dan disarankan `curl`. Tidak membutuhkan Composer, database server, atau dependensi apa pun.

---

## Instalasi & menjalankan

### 1. Frontend

```bash
cd frontend
npm install
npm run dev        # http://localhost:5173
```

Perintah lain:

```bash
npm run build      # type-check (tsc) + build produksi ke frontend/dist
npm run preview    # pratinjau hasil build di http://localhost:4173
npm run test       # unit test (Vitest) — 63 test untuk logika kritis
npm run typecheck  # hanya type-check
```

### 2. Backend (opsional)

Backend memberi dua hal: **sample API** untuk dicoba (auth, users, products, payments, echo, status code, delay) dan **CORS proxy** untuk API yang tidak mengirim header CORS.

```bash
cd backend
cp .env.example .env          # opsional — semua variabel punya nilai default
php -S 127.0.0.1:8080 -t public public/index.php
# atau: bash bin/serve.sh   ·   PORT=9000 bash bin/serve.sh

curl http://127.0.0.1:8080/api/health
```

Buka `http://localhost:5173/playground`, lalu di collection **Payment API** ada request yang langsung mengenai backend ini. Untuk memakai proxy: **Settings → Route requests through a proxy** → *Test connection* → aktifkan. Detail endpoint, konfigurasi, dan deployment ada di [`backend/README.md`](backend/README.md).

### 3. Data awal

Saat pertama dibuka, aplikasi membuat 5 collection contoh (Authentication, User Management, Product, Payment, Testing API — 29 request) dan 3 environment (Development, Production, Sandbox). Collection contoh memakai API publik yang mendukung CORS: `jsonplaceholder.typicode.com`, `dummyjson.com`, `fakestoreapi.com`, `httpbin.org`, `api.github.com`.

---

## Arsitektur frontend

```
frontend/src/
├── types/            Interface TypeScript untuk semua struktur data (RequestConfig, Collection, Environment, HistoryEntry, …)
├── lib/              Logika murni tanpa UI ( mudah di-unit test )
│   ├── request.ts        buildRequest(): config + variabel → URL, header, body final
│   ├── http.ts           executeRequest(): fetch / proxy, timeout, batas ukuran, pemetaan error (CORS, timeout, …)
│   ├── response.ts       pembacaan body dengan batas ukuran, deteksi tipe response
│   ├── url.ts            parser URL & query string yang toleran terhadap {{variabel}}
│   ├── env.ts            resolusi {{variabel}} dan variabel dinamis
│   ├── sensitive.ts      kebijakan kredensial: apa yang boleh disimpan / masuk history / diekspor
│   ├── json.ts           parser + pemindai error JSON (baris & kolom)
│   ├── tools.ts          UUID, Base64, URL, JWT, JSON→table, timestamp
│   └── transfer.ts       export/import collection & backup dengan validasi skema
├── stores/           Zustand
│   ├── workspace.ts      request yang sedang dibuka (LocalStorage, kredensial dihapus kecuali opt-in)
│   ├── library.ts        collections, requests, environments, history (IndexedDB)
│   ├── settings.ts       pengaturan (LocalStorage)
│   └── session.ts        exchange berjalan (tidak dipersist)
├── services/         storage IndexedDB + fallback, data seed
├── hooks/            useTheme, useMediaQuery
├── components/
│   ├── ui/               Button, Input, Select, Tabs, Modal, Toast, ConfirmDialog, Menu, Badge, KeyValueTable, CodeEditor
│   ├── layout/           Logo, Navbar, Footer
│   ├── landing/          Hero, Features, HowItWorks, Methods
│   ├── request/          RequestBuilder, RequestTabs, ParamsEditor, HeadersEditor, AuthorizationEditor, BodyEditor
│   ├── response/         ResponseViewer, JsonTree
│   └── playground/       Sidebar, CollectionsPanel, HistoryPanel, SavedRequestsPanel, EnvironmentPanel, SettingsPanel, DeveloperToolsPanel, Dialogs
└── pages/            LandingPage, PlaygroundPage, DocsPage
```

Semua tombol memiliki fungsi nyata; tidak ada data dummy sebagai pengganti fitur.

---

## Deployment

### Frontend → Vercel

`frontend/` adalah proyek Vite standar. Vercel mendeteksinya otomatis (`npm run build`, output `dist/`). File `vercel.json` sudah berisi rewrite SPA untuk routing client-side.

```bash
cd frontend
vercel            # atau push ke repository dan import di Vercel
```

> **Vercel tidak menjalankan PHP.** Backend **tidak** ikut di-deploy ke Vercel.

### Backend → hosting PHP

Host folder `backend/` di hosting apa pun yang mendukung PHP 8.1+ (shared hosting cPanel/Plesk, VPS, dsb). Titik masuknya adalah `public/index.php` — arahkan *document root* ke folder `public/`. Panduan Apache, Nginx + PHP-FPM, dan shared hosting ada di [`backend/README.md`](backend/README.md#7-catatan-deployment).

Setelah backend online, masukkan URL-nya di `https://<frontend>/playground` → **Settings → CORS proxy** (mis. `https://api.domain-anda.com/api/proxy`) dan tambahkan host tujuan ke `PROXY_ALLOWED_HOSTS` di `.env` backend.

### Sebelum publikasi

Ganti dua nilai placeholder di `frontend/src/config.ts`:

```ts
export const GITHUB_URL = 'https://github.com/your-username/api-playground';
export const CONTACT_EMAIL = 'hello@api-playground.dev';
```

---

## CORS: mengapa beberapa API tidak bisa dipanggil langsung

Request dikirim langsung dari browser dengan `fetch`, sehingga *same-origin policy* berlaku. Jika API tujuan tidak mengirim `Access-Control-Allow-Origin`, browser memblokir response dan hanya melaporkan error jaringan generik. API Playground menampilkannya sebagai **"Network or CORS error"** beserta daftar penyebab yang mungkin dan saran solusi.

Akibat yang sama, browser hanya mengekspos *CORS-safelisted response headers* (Cache-Control, Content-Language, Content-Length, Content-Type, Expires, Last-Modified, Pragma) ke JavaScript. Header lain (rate limit, request id, dsb.) baru terlihat jika server mengirim `Access-Control-Expose-Headers`. Tab **Headers** selalu menampilkan catatan ini.

**Solusi:** aktifkan proxy di Settings dan arahkan ke backend PHP yang Anda host sendiri. Proxy meneruskan request dari sisi server sehingga CORS tidak berlaku dan semua header terlihat.

---

## Keamanan & privasi

- **Kredensial tidak pernah disimpan secara default.** History selalu menghapus `Authorization` dan header yang namanya sensitif (token, secret, key, cookie). Request yang disimpan hanya menyimpan kredensial jika Anda mencentang *Save credentials with this request*.
- **Export tidak pernah berisi rahasia** — collection, backup, dan variabel environment bertanda *secret* selalu dikosongkan nilainya.
- **Response tidak pernah dieksekusi.** HTML hanya dirender di dalam `<iframe sandbox="">` tanpa JavaScript, dengan Content-Security-Policy ketat.
- **Validasi input:** hanya URL `http`/`https`, header dengan line-break ditolak, ukuran response dibatasi (default 5 MB, dapat diatur).
- **Proxy bukan proxy terbuka:** hanya host dalam allowlist, port 80/443 saja, alamat privat/loopback/link-local ditolak (perlindungan SSRF), redirect tidak diikuti, koneksi di-pinning ke IP tervalidasi. Lihat [`backend/README.md`](backend/README.md#256-aturan-keamanan-proxy).
- Tidak ada API key di source code; konfigurasi backend melalui `.env` (sudah di-`.gitignore`).

---

## Pengujian

```bash
cd frontend
npm run test        # 63 unit test: URL, variabel environment, sanitasi kredensial, request builder, JSON, tools, import/export
npm run build       # type-check + build produksi
```

Backend juga telah diverifikasi dengan PHP 8.5 (built-in server): seluruh endpoint CRUD, validasi (422), 401/404/405, preflight CORS, dan aturan proxy (403 untuk host di luar allowlist, loopback, metadata IP, dan port non-standar).

---

## Lisensi

MIT

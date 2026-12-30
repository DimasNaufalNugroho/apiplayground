# API Playground — Frontend

React 19 + Vite 8 + TypeScript + Tailwind CSS 4 + Zustand + CodeMirror 6.

```bash
npm install
npm run dev        # http://localhost:5173
npm run test       # unit test (Vitest)
npm run build      # type-check + build produksi → dist/
npm run preview    # pratinjau hasil build
```

Dokumentasi lengkap (fitur, arsitektur, deployment, CORS, keamanan) ada di [`../README.md`](../README.md).
Antarmuka backend yang menjadi tujuan proxy dijelaskan di [`../backend/README.md`](../backend/README.md).

Sebelum publikasi, ganti `GITHUB_URL` dan `CONTACT_EMAIL` di `src/config.ts`.

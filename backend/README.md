# API Playground — Backend

Backend REST API untuk **API Playground** (alat pengujian API berbasis browser). Ditulis dalam PHP 8.1+ **tanpa dependensi composer** dan terdiri dari tiga bagian:

1. **Sample API** untuk diuji dari frontend: autentikasi, users, products, payments, echo, status code, dan delay.
2. **CORS proxy** (`POST /api/proxy`) dengan *host allowlist* dan proteksi SSRF, aman untuk di-deploy publik (bukan open proxy).
3. **Health endpoint** (`GET /api/health`).

Semua respons berupa JSON dengan envelope yang konsisten:

```jsonc
// Sukses
{ "data": { ... } }                     // daftar terpaginasi menambahkan { "meta": { page, limit, total, total_pages } }

// Gagal
{ "error": { "message": "...", "details": { "field": ["pesan"] } } }   // "details" hanya ada bila relevan
```

Koleksi (collections) disimpan di sisi klien (IndexedDB), jadi **tidak ada endpoint koleksi** di server.

---

## 1. Persyaratan

| Komponen        | Wajib | Keterangan                                                            |
| --------------- | ----- | --------------------------------------------------------------------- |
| PHP             | 8.1+  | ext-pcre dan ext-json (selalu ada di PHP 8)                           |
| ext-curl        | –     | Disarankan. Transport proxy yang lebih cepat dan dapat "mengunci" IP yang sudah divalidasi. Tanpa ini proxy memakai stream context (`fopen`). |
| ext-mbstring    | –     | Tidak dibutuhkan                                                      |
| Composer        | –     | Opsional. Hanya untuk membuat autoloader; tanpa composer tetap jalan. |

Izin tulis dibutuhkan untuk folder `storage/` (menyimpan data JSON, kunci aplikasi, dan log).

---

## 2. Cara menjalankan

Masuk ke folder `backend/` lalu jalankan PHP built-in server:

```bash
cd api-playground/backend

# Salin konfigurasi (opsional, semua variabel punya nilai default)
cp .env.example .env

# Mulai server — salah satu dari:
php -S 127.0.0.1:8080 -t public public/index.php
bash bin/serve.sh                 # sama, dengan PORT/HOST yang bisa diubah lewat env

# Contoh: port lain dan server memproes permintaan secara paralel
PORT=9000 PHP_CLI_SERVER_WORKERS=4 bash bin/serve.sh   # server bawaan PHP memproses permintaan secara paralel
```

Cek bahwa server hidup:

```bash
curl http://127.0.0.1:8080/api/health
# {"data":{"status":"ok","time":"2024-05-01T10:00:00Z","timestamp":1714557600,"php_version":"8.3.6","version":"1.0.0"}}
```

Frontend secara default mengarahkan permintaan proxy ke `http://127.0.0.1:8080/api/proxy`.

> `PHP_CLI_SERVER_WORKERS` membuat built-in server menangani beberapa permintaan bersamaan. Tanpa itu, `GET /api/delay/5` akan menahan permintaan lain selama 5 detik (sifat bawaan server bawaan PHP, bukan bug aplikasi).

Jika ingin memakai autoloader Composer (opsional): `composer dump-autoload`. Bila folder `vendor/` tidak ada, `public/index.php` otomatis memakai autoloader PSR-4 bawaan di `src/Core/Autoloader.php`.

---

## 3. Konfigurasi

Konfigurasi dibaca dari environment variable (`Config::get('kunci.dengan.titik')`). File `.env` di root `backend/` dimuat jika ada; **variable environment asli selalu menang** atas nilai di `.env`. Lihat `.env.example` untuk penjelasan lengkap tiap variabel.

| Variabel                 | Default                                                                 | Keterangan |
| ------------------------ | ----------------------------------------------------------------------- | ---------- |
| `APP_NAME`               | `API Playground`                                                        | Nama aplikasi, hanya informasi. |
| `APP_ENV`                | `production`                                                            | `local` atau `production`. |
| `APP_DEBUG`              | `false`                                                                 | `true` = pesan error tak terduga dikembalikan ke klien. **Jangan aktifkan di produksi.** |
| `APP_KEY`                | *(kosong)*                                                              | Secret penanda tangan token (HMAC-SHA256). Kosong = dibuat otomatis sekali dan disimpan di `storage/data/.app_key`. |
| `AUTH_TOKEN_TTL`         | `3600`                                                                  | Umur token Bearer dalam detik. |
| `CORS_ALLOWED_ORIGINS`   | `*`                                                                     | Daftar origin (dipisah koma) atau `*`. Origin yang terdaftar di-echo apa adanya. |
| `CORS_ALLOW_CREDENTIALS` | `false`                                                                 | Kirim `Access-Control-Allow-Credentials: true`. Hanya efektif dengan daftar origin eksplisit. |
| `PROXY_ALLOWED_HOSTS`    | `jsonplaceholder.typicode.com,dummyjson.com,api.github.com,fakestoreapi.com,httpbin.org` | Host yang boleh dihubungi proxy (pencocokan eksak). |
| `PROXY_MAX_BODY_BYTES`   | `5242880`                                                               | Batas body respons upstream (5 MB); lebih dari itu dipotong dan ditandai `truncated`. |
| `PROXY_CONNECT_TIMEOUT`  | `10`                                                                    | Batas waktu koneksi TCP/TLS ke upstream (detik). |
| `TRUST_PROXY`            | `false`                                                                 | `true` = percaya `X-Forwarded-For` untuk IP klien (hanya di belakang reverse proxy tepercaya). |

---

## 4. Daftar endpoint

Base URL: `http://127.0.0.1:8080`. Semua respons memakai envelope `data` / `error` di atas.

### Health

| Method | Path          | Keterangan |
| ------ | ------------- | ---------- |
| GET    | `/api/health` | `{status:"ok", time, timestamp, php_version, version}` |

### Echo & utilitas

| Method | Path                   | Keterangan |
| ------ | ---------------------- | ---------- |
| ANY    | `/api/echo`            | Mengembalikan `{method, path, query, headers, body, ip}` dari permintaan. `body` berupa JSON/form terparse, string mentah bila bukan JSON, atau `null` bila kosong. |
| GET    | `/api/headers`         | Header permintaan saja. |
| GET    | `/api/status/{code}`   | Merespons dengan kode status `code` (100–599) dan body `{code, message}`. Di luar rentang → 422. |
| GET    | `/api/delay/{seconds}` | Tidur 0–5 detik (desimal diperbolehkan, mis. `1.5`) lalu mengembalikan `{delayed: seconds}`. |

Nilai header `Cookie` **selalu disamarkan** (`[redacted]`) pada endpoint echo. Catatan: kode 1xx (mis. 100) tidak dapat diamati browser sebagai respons akhir — gunakan 200–599 untuk pengujian.

### Autentikasi

| Method | Path                 | Body | Keterangan |
| ------ | -------------------- | ---- | ---------- |
| POST   | `/api/auth/register` | `{name, email, password}` | Password minimal 8 karakter. → 201 `{token, token_type:"Bearer", expires_in, user}` |
| POST   | `/api/auth/login`    | `{email, password}` | Kredensial salah → 401 `Invalid credentials`. → 200 `{token, token_type, expires_in, user}` |
| GET    | `/api/auth/me`       | header `Authorization: Bearer <token>` | Token tidak ada/kadaluarsa → 401. → `{id, name, email, username, role, createdAt}` |

Akun demo: `admin@api-playground.dev` / `password123` dan `tester@api-playground.dev` / `password123`.

```bash
curl -s -X POST http://127.0.0.1:8080/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"admin@api-playground.dev","password":"password123"}'

TOKEN=$(curl -s -X POST http://127.0.0.1:8080/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"tester@api-playground.dev","password":"password123"}' | sed -E 's/.*"token":"([^"]+)".*/\1/')

curl -s http://127.0.0.1:8080/api/auth/me -H "Authorization: Bearer $TOKEN"
```

### Users

| Method | Path             | Keterangan |
| ------ | ---------------- | ---------- |
| GET    | `/api/users`     | Query: `page` (≥1), `limit` (1–100), `search` (nama/email/username). → `{data: [...], meta: {...}}` |
| POST   | `/api/users`     | `{name, email, username, phone, website}` (+ `address`, `company` objek opsional) → 201 |
| GET    | `/api/users/{id}`| 404 bila tidak ada |
| PUT    | `/api/users/{id}`| Replace penuh (semua field wajib) |
| PATCH  | `/api/users/{id}`| Update sebagian (hanya field yang dikirim) |
| DELETE | `/api/users/{id}`| → 200 `{data: {deleted: true, id}}` |

Email dan username harus unik (422 dengan pesan per field). `website` harus URL `http(s)://` lengkap.

```bash
curl -s 'http://127.0.0.1:8080/api/users?page=1&limit=3&search=leanne'
curl -s http://127.0.0.1:8080/api/users/1
curl -s -X POST http://127.0.0.1:8080/api/users -H 'Content-Type: application/json' \
  -d '{"name":"Budi Santoso","email":"budi@example.com","username":"budi","phone":"+62 812 0000 0000","website":"https://budi.example"}'
curl -s -X PATCH http://127.0.0.1:8080/api/users/1 -H 'Content-Type: application/json' -d '{"phone":"021-555-0100"}'
curl -s -X DELETE http://127.0.0.1:8080/api/users/9
```

### Products

| Method | Path                | Keterangan |
| ------ | ------------------- | ---------- |
| GET    | `/api/products`     | Query `page`, `limit`, `search` (judul/deskripsi/kategori) |
| POST   | `/api/products`     | `{title, price, description, category, stock, rating}` → 201 |
| GET    | `/api/products/{id}`| 404 bila tidak ada |
| PUT    | `/api/products/{id}`| Replace penuh |
| PATCH  | `/api/products/{id}`| Update sebagian |
| DELETE | `/api/products/{id}`| → 200 `{data: {deleted: true, id}}` |

Aturan: `title` 2–200 karakter, `price` angka ≥ 0, `description` opsional, `category` 2–100 karakter, `stock` bilangan bulat ≥ 0, `rating` angka 0–5 (opsional).

```bash
curl -s -X POST http://127.0.0.1:8080/api/products -H 'Content-Type: application/json' \
  -d '{"title":"USB-C Cable 2m","price":9.9,"description":"Braided, 100 W","category":"accessories","stock":75,"rating":4.5}'
curl -s -X PATCH http://127.0.0.1:8080/api/products/4 -H 'Content-Type: application/json' -d '{"stock":25}'
```

### Payments

| Method | Path                     | Keterangan |
| ------ | ------------------------ | ---------- |
| GET    | `/api/payments/methods`  | Daftar metode pembayaran yang didukung. |
| GET    | `/api/payments`          | Pembayaran tersimpan (terbaru dahulu), terpaginasi. |
| POST   | `/api/payments`          | `{amount, currency, method, reference?}` → 201 `{id, amount, currency, method, status, reason, created_at}` |
| GET    | `/api/payments/{id}`     | 404 bila tidak ada. |

Aturan: `amount` angka > 0; `currency` salah satu `IDR`, `USD`, `EUR`, `GBP`; `method` salah satu `card`, `bank_transfer`, `ewallet`; `reference` opsional (maks. 100 karakter). **Amount di atas 10.000.000 ditolak** (`status: "declined"`, `reason: "amount_exceeds_limit"`), selain itu `status: "approved"` dan `reason: null`. Kedua hasil sama-sama mengembalikan HTTP 201 karena sumber daya pembayaran tetap dibuat.

```bash
curl -s -X POST http://127.0.0.1:8080/api/payments -H 'Content-Type: application/json' \
  -d '{"amount":149900,"currency":"IDR","method":"card","reference":"INV-2024-0042"}'
curl -s -X POST http://127.0.0.1:8080/api/payments -H 'Content-Type: application/json' \
  -d '{"amount":25000000,"currency":"IDR","method":"ewallet"}'
curl -s http://127.0.0.1:8080/api/payments/pay_5f1c9a2e7b3d4c68
```

### CORS proxy

`POST /api/proxy` — lihat bagian 5.

### Ringkasan kode status

| Kode | Arti |
| ---- | ---- |
| 200  | Sukses / daftar / update / delete |
| 201  | Sumber daya dibuat (register, user, product, payment) |
| 204  | Preflight CORS (`OPTIONS`) atau `/api/status/204` |
| 400  | Body proxy bukan JSON |
| 401  | Token tidak ada, tidak valid, atau kadaluarsa; kredensial login salah |
| 403  | Host proxy tidak diizinkan / port selain 80 & 443 / IP privat |
| 404  | Route atau sumber daya tidak ditemukan |
| 405  | Method tidak didukung untuk path tersebut (dengan header `Allow`) |
| 422  | Validasi gagal (`details` berisi pesan per field) |
| 502  | Proxy: upstream tidak dapat dihubungi (`Upstream request failed: <alasan>`) |
| 504  | Proxy: upstream kehabisan waktu |
| 500  | Error tak terduga (pesan generik; detail hanya di `storage/logs/app.log`) |

---

## 5. CORS proxy (`POST /api/proxy`)

Proxy meneruskan satu permintaan HTTP ke host yang diizinkan dan mengembalikan hasilnya sebagai JSON. Ini memungkinkan frontend menguji API yang tidak mengirim header CORS.

### Kontrak permintaan

```json
{
  "method": "GET",                                  // GET, POST, PUT, PATCH, DELETE, HEAD, OPTIONS
  "url": "https://api.github.com/users/octocat",    // wajib http:// atau https://, tanpa kredensial di URL
  "headers": { "X-Example": "value" },              // objek string → string (opsional)
  "body": "raw string atau null",                   // string atau null (opsional)
  "timeout": 30                                     // 1–60 detik, default 30
}
```

Validasi gagal → 422 `Validation failed` dengan `details` per field. Body bukan JSON → 400.

### Kontrak respons (HTTP 200 selalu ketika upstream menjawab, apa pun statusnya)

```json
{
  "data": {
    "status": 200,
    "statusText": "OK",
    "httpVersion": "2",
    "headers": [{ "name": "Content-Type", "value": "application/json" }],
    "body": "...",
    "bodyEncoding": "utf8",
    "truncated": false,
    "time": 123,
    "size": 456
  }
}
```

- `body` berisi teks UTF-8 ketika *content-type* upstream mirip teks (json, xml, text, javascript, form, csv, html, yaml); selain itu `bodyEncoding` menjadi `"base64"`.
- `time` dalam milidetik, `size` jumlah byte body yang disimpan (maks. `PROXY_MAX_BODY_BYTES`, lebih dari itu `truncated: true`).
- Redirect (3xx) **tidak diikuti**; respons 3xx dikembalikan apa adanya.
- Kegagalan koneksi ke upstream → 502; waktu habis → 504.

### Aturan keamanan proxy

1. Host (huruf kecil, titik akhir dibuang) harus ada di `PROXY_ALLOWED_HOSTS` — pencocokan eksak, tanpa wildcard.
2. Hanya port 80 dan 443.
3. Host harus bisa di-resolve, dan **semua** alamat hasil resolve (A dan AAAA) harus publik: loopback, privat, link-local (termasuk `169.254.169.254` metadata cloud), CGNAT, multicast, reserved, dan rentang dokumentasi ditolak, termasuk bentuk IPv6 yang menyematkan IPv4 privat (`::ffff:10.0.0.1`, NAT64, 6to4).
4. URL dengan kredensial (`user:pass@host`) ditolak.
5. Header *hop-by-hop* (`Host`, `Content-Length`, `Connection`, `Keep-Alive`, `Transfer-Encoding`, `Upgrade`, `TE`, `Trailer`, `Proxy-*`) serta `Expect`, `Accept-Encoding`, dan `User-Agent` klien dibuang; `User-Agent` diatur tetap ke `API-Playground-Proxy/1.0`; `Content-Type` hanya dikirim bila ada body.
6. Verifikasi TLS selalu aktif; tidak ada shell exec, tidak ada `eval`.
7. Dengan ext-curl, koneksi "dikunci" ke IP yang sudah divalidasi (`CURLOPT_RESOLVE`) sehingga *DNS rebinding* antara pemeriksaan dan koneksi tidak mungkin terjadi. Transport fallback (stream) tidak bisa melakukan ini — itulah alasan ext-curl disarankan.

Pelanggaran aturan 1–3 → 403 `{"error":{"message":"Host not allowed or resolves to a private address"}}` (port lain → 403 dengan pesan khusus).

### Menambahkan host ke allowlist

Edit `PROXY_ALLOWED_HOSTS` di `.env` (atau environment variable), dipisah koma:

```dotenv
PROXY_ALLOWED_HOSTS=jsonplaceholder.typicode.com,dummyjson.com,api.github.com,fakestoreapi.com,httpbin.org,api.example.com
```

Lalu restart server. Sub-domain harus didaftarkan satu per satu (`api.example.com` dan `www.example.com` adalah dua entri). **Hanya tambahkan host yang Anda percayai**: setiap host dalam daftar dapat dihubungi oleh siapa pun yang bisa mengakses endpoint proxy ini.

### Contoh

```bash
curl -s -X POST http://127.0.0.1:8080/api/proxy \
  -H 'Content-Type: application/json' \
  -d '{"method":"GET","url":"https://api.github.com/users/octocat","headers":{"Accept":"application/vnd.github+json"},"body":null,"timeout":20}'

# Akan ditolak: host tidak ada dalam allowlist
curl -s -X POST http://127.0.0.1:8080/api/proxy \
  -H 'Content-Type: application/json' \
  -d '{"method":"GET","url":"https://example.com/"}'

# Akan ditolak: alamat privat (meskipun hostnya dimasukkan ke allowlist)
curl -s -X POST http://127.0.0.1:8080/api/proxy \
  -H 'Content-Type: application/json' \
  -d '{"method":"GET","url":"http://127.0.0.1/api/health"}'
```

---

## 6. Catatan keamanan

- **SSRF & allowlist.** Proxy tidak pernah memakai URL secara langsung: `App\Support\SsrfGuard` memvalidasi skema, port, host, dan hasil resolve DNS sebelum koneksi dibuka. Jangan pernah mengganti pencocokan eksak menjadi pencocokan `contains`/`endsWith` — bentuk seperti `evil-httpbin.org` akan lolos.
- **CORS `*` dan autentikasi.** Default `CORS_ALLOWED_ORIGINS=*` cocok untuk pengembangan lokal. Jika backend ini bisa diakses publik atau Anda menambahkan autentikasi nyata, **ganti dengan daftar origin eksplisit** (mis. `https://app.example.com,http://localhost:5173`). Server tidak pernah mengirim `*` bersama `Access-Control-Allow-Credentials`; bila `CORS_ALLOW_CREDENTIALS=true` sementara daftar masih `*`, header credentials sengaja tidak dikirim.
- **`APP_KEY`.** Di produksi isi dengan nilai acak 32+ karakter (`php -r "echo bin2hex(random_bytes(32));"`). Tanpa itu, kunci dibuat otomatis dan disimpan di `storage/data/.app_key`; menghapus file tersebut membuat semua token yang ada tidak valid.
- **Kredensial & cookie.** Password disimpan sebagai hash (`password_hash`). Endpoint echo menyamarkan nilai `Cookie`. Logger secara otomatis menyamarkan key sensitif (`authorization`, `cookie`, `password`, `token`, `*_key`, ...) dan proxy hanya mencatat metode, host, status, dan waktu — **tidak pernah** header, query string, body, Authorization, atau API key.
- **`APP_DEBUG`.** Biarkan `false` di produksi. Error tak terduga mengembalikan pesan generik; stack trace (tanpa nilai argumen) hanya ditulis ke `storage/logs/app.log`.
- **Error & validasi.** Route tidak dikenal → 404 JSON; method salah → 405 JSON + header `Allow`; validasi → 422 JSON dengan pesan per field. Tidak ada stack trace yang bocor ke klien.
- **Rate limiting.** Tidak disertakan (tidak ada dependensi). Untuk deploy publik, batasi `/api/proxy` di level web server (lihat contoh Nginx di bawah) atau letakkan di belakang CDN/gateway.

---

## 7. Catatan deployment

Aturan penting untuk semua setup: **document root harus menunjuk ke folder `public/`**, sehingga `src/`, `storage/`, `.env`, dan `composer.json` tidak dapat diakses dari web.

### Apache

Aktifkan `mod_rewrite`, arahkan `DocumentRoot` ke `.../backend/public`. Aturan rewrite dan penolakan akses dotfile sudah ada di `public/.htaccess`:

```apache
<VirtualHost *:80>
    ServerName api.example.com
    DocumentRoot /var/www/api-playground/backend/public
    <Directory /var/www/api-playground/backend/public>
        AllowOverride All
        Require all granted
    </Directory>
</VirtualHost>
```

### Nginx + PHP-FPM

```nginx
server {
    listen 80;
    server_name api.example.com;
    root  /var/www/api-playground/backend/public;
    index index.php;

    location / {
        try_files $uri $uri/ /index.php?$query_string;
    }

    location ~ \.php$ {
        include fastcgi_params;
        fastcgi_param SCRIPT_FILENAME $document_root$index.php;   # semua request masuk ke index.php
        fastcgi_param HTTP_AUTHORIZATION $http_authorization;     # jangan hilangkan header Authorization
        fastcgi_pass unix:/run/php/php8.3-fpm.sock;
    }

    location ~ /\. { deny all; }

    # Opsional: batasi penggunaan proxy untuk deploy publik.
    # Definisikan dahulu di blok http{}:  limit_req_zone $binary_remote_addr zone=proxy:10m rate=10r/m;
    location = /api/proxy {
        limit_req zone=proxy burst=10 nodelay;
        try_files $uri /index.php?$query_string;
    }
}
```

Pastikan `client_max_body_size` cukup (mis. `6m`) untuk body proxy hingga 5 MB.

### Shared hosting (cPanel/Plesk)

1. Unggah folder `backend/` (mis. ke `~/api-playground-backend/`) dan arahkan *document root* domain/subdomain ke `.../backend/public`.
2. Pastikan PHP 8.1+ dipilih, dan folder `storage/` dapat ditulis oleh PHP (umumnya izin `0755` dengan kepemilikan user hosting).
3. Salin `.env.example` menjadi `.env` dan isi `APP_KEY` serta `CORS_ALLOWED_ORIGINS`.
4. Bila hosting tidak mengizinkan `Options`/`AllowOverride`, aturan `.htaccess` bawaan tetap aman karena hanya memakai `mod_rewrite` dan `FilesMatch` yang umum didukung.

### Vercel / Netlify / platform serverless JS

**Vercel tidak menjalankan PHP.** Frontend API Playground bisa di-hosting di Vercel sebagai situs statis, tetapi backend ini harus dijalankan di server PHP (VPS, shared hosting, Docker, dsb.). Setelah backend aktif, arahkan **Settings → Proxy URL** di frontend ke `https://<domain-backend>/api/proxy`.

### Docker (contoh)

```bash
docker run --rm -p 8080:8080 \
  -v "$PWD":/app -w /app/public \
  -e CORS_ALLOWED_ORIGINS=https://app.example.com \
  php:8.3-cli php -S 0.0.0.0:8080 index.php
```

Contoh di atas memakai server bawaan PHP untuk percobaan; untuk produksi gunakan PHP-FPM + Nginx/Apache.

---

## 8. Struktur direktori

```
backend/
├── composer.json            # PSR-4 autoload "App\\" → src/, tanpa dependensi
├── .env.example             # dokumentasi semua variabel konfigurasi
├── bin/serve.sh             # menjalankan php -S pada port 8080
├── public/
│   ├── index.php            # front controller (autoload, config, CORS, router, error → JSON)
│   └── .htaccess            # Apache: rewrite ke index.php, tolak dotfile
├── routes/api.php           # tabel route [METHOD, PATH, [Controller, 'method']]
├── src/
│   ├── Config/              # Config::get(), parser .env, config.php
│   ├── Core/                # Router, Request, Response, Autoloader, Http/Exception
│   ├── Middleware/          # CorsMiddleware
│   ├── Controllers/         # Health, Echo, Auth, User, Product, Payment, Proxy
│   └── Support/             # Validator, JsonStore, Jwt, SsrfGuard, Logger, Paginator, StatusCodes, Seeds
└── storage/
    ├── data/                # users.json, products.json, payments.json, accounts.json, .app_key
    └── logs/app.log         # log aplikasi (tanpa data sensitif)
```

Data sample (8 users, 10 products, 3 payments, 2 akun demo) dibuat otomatis saat pertama kali dibaca. Menghapus file JSON di `storage/data/` mengembalikan data sample.

---

## 9. Troubleshooting

| Gejala | Penyebab & solusi |
| ------ | ----------------- |
| `{"error":{"message":"Internal server error"}}` pada endpoint users/products | Folder `storage/` tidak dapat ditulis. Periksa izin folder, lihat `storage/logs/app.log`. |
| Proxy menjawab 403 | Host tidak ada di `PROXY_ALLOWED_HOSTS`, memakai port selain 80/443, atau resolve ke alamat privat. |
| Proxy menjawab 502 | Upstream tidak terjangkau dari server, atau sertifikat TLS tidak terverifikasi. Jangan pernah mematikan verifikasi TLS. |
| Header `Authorization` tidak terbaca di `/api/auth/me` | Beberapa setup FastCGI membuang header ini. Tambahkan `fastcgi_param HTTP_AUTHORIZATION $http_authorization;` (Nginx) atau `SetEnvIf Authorization "(.*)" HTTP_AUTHORIZATION=$1` (Apache). |
| Preflight CORS gagal | Pastikan `CORS_ALLOWED_ORIGINS` memuat origin frontend persis (skema + host + port), lalu restart server. |
| Permintaan lain tertahan saat memanggil `/api/delay` | Server bawaan PHP satu proses. Jalankan dengan `PHP_CLI_SERVER_WORKERS=4`. |

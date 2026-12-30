#!/usr/bin/env bash
#
# Starts PHP's built-in development server for the API Playground backend.
#
#   bash bin/serve.sh              # http://127.0.0.1:8080
#   PORT=9000 bash bin/serve.sh    # custom port
#   HOST=0.0.0.0 PORT=8080 bash bin/serve.sh
#
# PHP_CLI_SERVER_WORKERS (optional) makes the built-in server handle requests in
# parallel - useful so that /api/delay does not block other requests.

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
HOST="${HOST:-127.0.0.1}"
PORT="${PORT:-8080}"

if ! command -v php >/dev/null 2>&1; then
  echo "Error: PHP was not found in PATH. PHP 8.1 or newer is required." >&2
  exit 1
fi

echo "API Playground backend"
echo "  Document root : ${ROOT}/public"
echo "  URL           : http://${HOST}:${PORT}"
echo "  Health check  : curl http://${HOST}:${PORT}/api/health"
echo "Press Ctrl+C to stop."
echo

exec php -S "${HOST}:${PORT}" -t "${ROOT}/public" "${ROOT}/public/index.php"

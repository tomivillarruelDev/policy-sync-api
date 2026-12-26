#!/usr/bin/env bash
# Corre todos los tests: navegador, API y unitarios. Registros en /tmp/policy-tests.
root="$(cd "$(dirname "$0")/../.." && pwd)"
logs=/tmp/policy-tests
mkdir -p "$logs"
# Librerías de Chromium instaladas sin permisos de administrador.
libs="$HOME/.cache/pw-libs/usr/lib/x86_64-linux-gnu"
[ -d "$libs" ] && export LD_LIBRARY_PATH="$libs"

status=0
(cd "$root/client" && npx playwright test) > "$logs/navegador.log" 2>&1 || status=1
(cd "$root/server" && npx jest --config ./test/jest-e2e.json --runInBand --forceExit) > "$logs/api.log" 2>&1 || status=1
(cd "$root/server" && npx jest) > "$logs/unitarios.log" 2>&1 || status=1

grep -E "^\s+[0-9]+ (passed|failed)" "$logs/navegador.log"
grep -h "^Tests:" "$logs/api.log" "$logs/unitarios.log"
exit $status

#!/usr/bin/env bash
# Runs the real migrations and the real pgTAP test files against a throwaway
# PostgreSQL cluster, for when Docker (and so `supabase start`) is unavailable.
#
#   ./supabase/tests/local/run.sh
#
# `pnpm db:test` against a local Supabase is the real thing; this is the
# fallback, and it uses the same migration and test files so it cannot drift.
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
# A short path: PostgreSQL's unix socket name has a low length limit.
run_dir="${TMPDIR:-/tmp}/lq-pgtest-$$"
port="${LQ_TEST_PORT:-54399}"
export PGHOST=127.0.0.1 PGPORT="$port" PGUSER="$(whoami)" PGDATABASE=postgres
export LC_ALL=C

cleanup() {
  pg_ctl -D "$run_dir/data" -m immediate stop >/dev/null 2>&1 || true
  rm -rf "$run_dir"
}
trap cleanup EXIT

mkdir -p "$run_dir"
initdb -D "$run_dir/data" -U "$PGUSER" --locale=C --encoding=UTF8 >/dev/null
pg_ctl -D "$run_dir/data" -o "-p $port -k $run_dir -c listen_addresses=127.0.0.1" \
  -l "$run_dir/postgres.log" -w start >/dev/null

psql -v ON_ERROR_STOP=1 -q -f "$root/supabase/tests/local/shim.sql" >/dev/null

for migration in "$root"/supabase/migrations/*.sql; do
  psql -v ON_ERROR_STOP=1 -q -f "$migration" >/dev/null
done
echo "migrations applied: $(ls "$root"/supabase/migrations/*.sql | wc -l | tr -d ' ')"

failures=0
for test_file in "$root"/supabase/tests/*.test.sql; do
  name="$(basename "$test_file")"
  # The shim provides pgTAP's functions directly, so skip creating the
  # extension; everything else in the file runs exactly as written.
  if output="$(grep -v 'create extension .*pgtap' "$test_file" | psql -v ON_ERROR_STOP=1 -q 2>&1)"; then
    echo "  ok   $name — $(grep -cE '^ +ok - ' <<<"$output" || true) assertions"
  else
    failures=$((failures + 1))
    echo "  FAIL $name"
    echo "$output" | sed 's/^/       /'
  fi
done

[ "$failures" -eq 0 ] || { echo "$failures test file(s) failed"; exit 1; }
echo "all pgTAP tests passed"

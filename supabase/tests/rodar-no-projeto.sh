#!/usr/bin/env bash
# Roda os testes pgTAP no projeto Supabase linkado, sem Docker.
# Cada arquivo roda numa transação com ROLLBACK: nada fica gravado
# (só as sequências de id avançam). Com Docker, prefira `npx supabase test db`.
#
#   bash supabase/tests/rodar-no-projeto.sh            # todos
#   bash supabase/tests/rodar-no-projeto.sh 02         # só os que começam com 02
set -euo pipefail
cd "$(dirname "$0")/../.."
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT

cat > "$tmp/resumo.sql" <<'SQL'
select (select count(*) from saida_tap) as total,
       (select count(*) from saida_tap where linha like 'ok%') as ok,
       coalesce((select string_agg(linha, ' || ') from saida_tap where linha not like 'ok%'), '') as falhas;
SQL

falhou=0
for f in supabase/tests/${1:-}*.sql; do
  # Injeta a fixture, grava cada asserção numa tabela temporária e troca o finish() por um resumo
  FX="supabase/tests/fixture.psql" RS="$tmp/resumo.sql" awk '
    /^begin;$/ { print; print "create temp table saida_tap (linha text); grant all on saida_tap to public;"; next }
    /ir fixture[.]psql/ { while ((getline l < ENVIRON["FX"]) > 0) print l; next }
    /^select [*] from finish/ { while ((getline l < ENVIRON["RS"]) > 0) print l; next }
    /^select (is|ok|isnt|throws_ok|lives_ok|results_eq)\(/ { sub(/^select /, "insert into saida_tap select "); print; next }
    { print }' "$f" > "$tmp/teste.sql"
  saida="$(npx supabase db query --linked -f "$tmp/teste.sql" 2>&1 || true)"
  total=$(grep -oE '"total": [0-9]+' <<<"$saida" | grep -oE '[0-9]+' || echo 0)
  ok=$(grep -oE '"ok": [0-9]+' <<<"$saida" | grep -oE '[0-9]+' || echo 0)
  if [[ "$total" -gt 0 && "$total" == "$ok" ]]; then
    echo "ok   $f ($ok/$total)"
  else
    falhou=1
    echo "FALHA $f ($ok/$total)"
    grep -E '"falhas"|ERROR|error' <<<"$saida" || true
  fi
done
exit $falhou

# Ajudax

Sistema de chamados (helpdesk) multi-tenant para software houses. Fase 1: ciclo completo do chamado — portal do solicitante, atendimento por setor, SLA por categoria com horário comercial e pausas, distribuição automática, reabertura, avaliação, notificações por e-mail e relatórios.

**Estado:** as 8 etapas do kickoff estão implementadas: setup e login; plataforma de empresas; administração; portal; área interna; painel em tempo real; e-mails; relatórios com CSV. A Edge Function de e-mail ainda precisa de deploy e de segredos configurados (ver "E-mails").

## Stack

Next.js 16 (App Router, `proxy.ts`, Cache Components) · TypeScript · Tailwind 4 · shadcn/ui (Radix) · Supabase (Postgres + RLS, Auth, Storage, Realtime, pg_cron, Edge Functions) · react-hook-form + zod · date-fns · Resend.

## Estrutura

```
docs/                         kickoff, requisitos da fase 1, prompt do Stitch
supabase/
  migrations/                 banco (append-only)
  functions/enviar-emails/    Edge Function (Deno) que esvazia a fila de e-mails via Resend
  tests/                      testes pgTAP (fixture.psql + um arquivo por tema)
  testes-smoke/               teste de fumaça do banco em Postgres puro
  config.toml                 projeto local; expõe administracao e atendimento
src/
  proxy.ts                    renova a sessão e faz o roteamento por perfil
  app/(auth)/                 login, recuperar senha, definir senha
  app/auth/confirm/           destino dos links de e-mail do Supabase
  app/anexos/[id]/            download de anexo (URL assinada, RLS decide)
  app/app/                    área interna: painel, chamados, relatórios, admin/*
  app/portal/                 portal do solicitante e do gerente do cliente
  app/plataforma/             super admin (empresas)
  components/ui/              componentes shadcn/ui
  components/chamados/        StatusBadge, SlaBadge, Conversa, Timeline, anexos, tabela, tempo real
  components/formulario.tsx   modal, selects, switches e o hook useAcao (toast do resultado)
  lib/sessao.ts               sessão atual (RPC administracao.meu_perfil) e guardas
  lib/contexto.ts             sessão + clientes por schema para páginas e Server Actions
  lib/chamados.ts             consultas compartilhadas das listas de chamados
  lib/sla.ts                  formatação de prazos e datas (cálculo fica no banco)
  lib/dominios.ts             códigos das tabelas de domínio
  lib/supabase/               clientes navegador, servidor, admin (service role) e proxy
  types/database.ts           tipos do banco
```

## Como rodar

### 1. Dependências

```bash
npm install
cp .env.example .env.local   # no Windows: copy .env.example .env.local
```

Preencha `.env.local` com a URL e as chaves do projeto Supabase (Settings > API).

### 2. Banco

```bash
npx supabase link --project-ref <ref-do-projeto>
npx supabase db push         # aplica todas as migrations (inclui pg_cron/pg_net e agendamentos)
npm run db:tipos             # regenera src/types/database.ts a partir do banco real
```

No painel do Supabase:

- **Settings > API > Exposed schemas:** adicione `administracao` e `atendimento`. Não exponha `app`.
- **Authentication > URL Configuration:** Site URL = `APP_URL`; em Redirect URLs, inclua `APP_URL/**`.
- **Authentication > Email Templates:**
  - *Invite user*: link `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=invite&next=/definir-senha`
  - *Reset password*: link `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/definir-senha`

### 3. Primeiro acesso

1. Crie a sua conta no painel (Authentication > Users > Add user) e torne-a super admin (SQL Editor):
   ```sql
   insert into administracao.super_admins (user_id) values ('<uuid do usuário>');
   ```
2. Entre no Ajudax: você cai em `/plataforma`. Cadastre a empresa e convide o primeiro administrador. O convite vai por e-mail.
3. O administrador entra em `/app`. Em Configurações, cadastra setores, equipe, produtos, categorias, prazos de SLA e clientes, e convida os solicitantes.

Um mesmo usuário que seja super admin entra sempre em `/plataforma`; use contas diferentes para os dois papéis.

### 4. Desenvolvimento

```bash
npm run dev        # http://localhost:3000
npm run typecheck
npm run lint
npm run build
```

## E-mails (Edge Function `enviar-emails`)

O banco enfileira os e-mails em `atendimento.fila_emails`. O job `ajudax-emails` (pg_cron, a cada minuto) chama a Edge Function, que envia pelo Resend. Em caso de falha, o banco agenda nova tentativa com espera crescente (até 5 tentativas). Para ativar:

1. No Resend, verifique o domínio da plataforma e gere uma API key.
2. Gere um segredo aleatório (ex.: `openssl rand -hex 32`) e configure a função:
   ```bash
   npx supabase secrets set RESEND_API_KEY=... ENVIAR_EMAILS_SEGREDO=... EMAIL_REMETENTE=notificacoes@seu-dominio.com.br APP_URL=https://seu-app EMAIL_REPLY_TO=
   npx supabase functions deploy enviar-emails --no-verify-jwt
   ```
3. Cadastre no Vault (SQL Editor) o endereço das funções e o mesmo segredo:
   ```sql
   select vault.create_secret('https://<ref>.supabase.co/functions/v1', 'ajudax_funcoes_url');
   select vault.create_secret('<mesmo ENVIAR_EMAILS_SEGREDO>', 'ajudax_emails_segredo');
   ```

Sem os segredos no Vault, o job não faz nada e os e-mails ficam na fila. Os jobs `ajudax-sla` (2 min) e `ajudax-fechamento` (15 min) já rodam.

## Testes do banco (pgTAP)

`supabase/tests/` cobre os seguintes cenários:

- soma de minutos úteis com feriado e almoço;
- distribuição por menor carga e por maior tempo sem receber, ausentes e fila;
- isolamento entre empresas, clientes e setores;
- nota interna invisível ao solicitante;
- pausa e retomada de SLA;
- reclassificação contada desde a abertura;
- reabertura bloqueada;
- fechamento automático;
- fila de e-mails inacessível;
- regras dos cadastros;
- relatório por atendente;
- corresponsáveis e cards do painel personalizável.

```bash
npx supabase test db                         # com Docker (banco local)
bash supabase/tests/rodar-no-projeto.sh      # sem Docker: roda no projeto linkado, cada arquivo com ROLLBACK
```

## Teste de fumaça do banco

Roda as migrations num PostgreSQL 15+ puro, com um stub mínimo de `auth` e `storage`.

```bash
docker run -d --name ajudax-pg -e POSTGRES_PASSWORD=postgres -p 5499:5432 postgres:16
export PGHOST=localhost PGPORT=5499 PGUSER=postgres PGPASSWORD=postgres
psql -c "create database ajudax"
psql -d ajudax -f supabase/testes-smoke/00_stub_supabase.sql
# a migration de agendamentos precisa de pg_cron/pg_net/Vault (só existem no Supabase)
for f in supabase/migrations/*.sql; do case "$f" in *agendamentos*) continue;; esac; psql -d ajudax -v ON_ERROR_STOP=1 -f "$f"; done
psql -d ajudax -f supabase/testes-smoke/01_smoke.sql | grep -E "ok|ERROR"
```

Todas as linhas devem começar com `ok`. Não rode o stub contra um projeto Supabase real.

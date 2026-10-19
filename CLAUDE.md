# Ajudax — regras do projeto

Helpdesk multi-tenant para software houses. Stack: Next.js (App Router) + TypeScript + Tailwind + shadcn/ui + Supabase (projeto `mcpaydipvkbibqeqsurg`, região us-east-1). Deploy do app em VPS Hostinger com EasyPanel.

Documentação completa: `docs/kickoff-claude-code.md` (prompt de implementação), `docs/requisitos-fase1.md`, `docs/prompt-stitch.md`.

## Banco de dados

- Schemas:
  - `administracao`: núcleo compartilhado (empresas, usuários, setores, clientes, solicitantes, produtos, horários, feriados).
  - `atendimento`: tudo que só existe por causa do chamado.
  - `app`: funções internas. **Nunca expor na API, nunca chamar do front.**
  - `public`: vazio. Não crie nada nele.
- Dependência: `atendimento` → `administracao`, nunca o contrário. Módulos futuros (visitas, implantação) ganham schema próprio com a mesma regra.
- Migrations são **append-only**: nunca edite uma migration já aplicada; crie outra.
- **Sem ENUM.** Valores fixos ficam em tabelas de domínio (PK `codigo` text, somente leitura). Valores que a empresa personaliza ficam em tabelas com `empresa_id`.
- **IDs:** `bigint generated always as identity`. Nunca informe id em insert. Usuários têm `id` numérico + `user_id uuid` (Supabase Auth).
- **URLs não expõem id sequencial**: chamado é acessado pelo número (`/app/chamados/HD-10482`).
- Multi-tenant: toda tabela de negócio tem `empresa_id` e FKs compostas `(empresa_id, id)`.
- Isolamento é responsabilidade do **RLS**. Filtros no front são só de interface.
- Escrita em `chamados`, `mensagens`, `anexos`, `chamado_eventos` **somente via RPC** (`atendimento.*`). Insert/update direto é bloqueado pelo banco.
- Regras de SLA, distribuição e transição de status vivem no banco. Não duplique no TypeScript.
- Toda regra olha o **comportamento** do status (`comportamentos_status.codigo`), nunca o nome.

## Next.js 16 (leia antes de mexer)

- Esta versão tem mudanças grandes. Consulte `node_modules/next/dist/docs/` (ver `AGENTS.md`) antes de usar uma API que você não verificou.
- `src/proxy.ts` substitui o antigo `middleware.ts`. Ele só renova a sessão e faz o roteamento grosso; a checagem de perfil fica nos layouts (`exigirSessao`, `exigirPerfil` em `src/lib/sessao.ts`).
- **Cache Components está ligado.** Leitura de sessão/cookies precisa estar dentro de `<Suspense>`. Os layouts de `/app`, `/portal` e `/plataforma` já envolvem as páginas; dentro deles, páginas podem chamar `exigirPerfil()` direto. Fora deles, crie a boundary.
- `params` e `searchParams` são Promises (`await params`). Use os tipos globais `PageProps<"/rota">` e `LayoutProps<"/rota">`.
- A fonte Plus Jakarta Sans está embutida em `src/app/fontes/` (sem Google Fonts).

## Código

- Sessão atual: `obterSessao()` (uma RPC `administracao.meu_perfil` por requisição). Não consulte `usuarios_internos` para descobrir quem está logado.
- Cliente Supabase por schema: `supabase.schema('atendimento')`, `supabase.schema('administracao')` (centralizar em `src/lib/supabase/schemas.ts`).
- Service role só em código de servidor (`src/lib/supabase/admin.ts`, `import 'server-only'`).
- Textos, datas e mensagens em **pt-BR**; datas no fuso da empresa (`empresas.fuso_horario`).
- Erros das RPCs já vêm em português: exibir como toast.
- Modal para cadastros simples e ações rápidas; tela com URL própria para chamado e cliente.
- Visual fiel ao protótipo do Google Stitch; onde divergir dos requisitos, os requisitos vencem.
- Tokens do design system em `src/app/globals.css` (primária, `sucesso`, `terciaria`, `alerta`, `perigo`, `invertida`). Não use cores soltas do Tailwind para estados de SLA/status: use os tokens ou a `cor` vinda do banco.
- Componentes shadcn/ui ficam em `src/components/ui/`. Para adicionar outros: `npx shadcn@latest add <nome>`.
- Tipos do banco: `npm run db:tipos` depois de cada migration.

## Testes

- `supabase/testes-smoke/`: teste de fumaça do banco (Postgres puro com stub do Supabase). Ver `README.md`.
- Testes novos de banco: pgTAP em `supabase/tests/` (`supabase test db`).

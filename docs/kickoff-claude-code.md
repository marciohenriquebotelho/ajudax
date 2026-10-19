Você é um desenvolvedor sênior. Implemente o sistema **Ajudax** do zero.
Stack: Next.js (App Router, versão estável atual) + TypeScript + Tailwind + Supabase.
Não me explique — apenas implemente. Pare e pergunte só se uma decisão for irreversível.

## Sistema

Ajudax é um helpdesk multi-tenant para software houses. Cada **empresa** (tenant) atende seus **clientes** (clínicas, lojas, prefeituras), cujos funcionários — os **solicitantes** — abrem chamados sobre os **produtos** (sistemas) que o cliente contratou. A equipe interna da empresa é organizada em **setores** e atende só os chamados dos seus setores.

Esta é a **Fase 1**: o ciclo completo do chamado. A primeira empresa usuária é a software house do dono do projeto, substituindo a ferramenta atual. Critério de pronto: a equipe atende todos os chamados de uma semana só pelo Ajudax.

**Perfis**

| Perfil | Área | Pode fazer |
|---|---|---|
| Solicitante | Portal | Abrir, acompanhar e responder os próprios chamados; avaliar; reabrir dentro da janela |
| Gerente do cliente | Portal | Tudo do solicitante + ver todos os chamados do seu cliente |
| Atendente | Interna | Chamados dos seus setores; responder, notas internas, mudar status, reclassificar, reatribuir os próprios, transferir de setor, bloquear reabertura, marcar-se ausente |
| Supervisor | Interna | Tudo do atendente + relatórios dos seus setores |
| Administrador | Interna | Todos os chamados e todas as configurações da empresa; reatribui qualquer chamado |
| Super admin | Plataforma | Cria e ativa/desativa empresas. Não vê chamados |

**Conceitos que o código precisa respeitar**

- **Status com comportamento.** A empresa cria quantos status quiser, mas cada um tem um dos 7 comportamentos fixos (`novo`, `em_andamento`, `aguardando_solicitante`, `aguardando_terceiro`, `resolvido`, `fechado`, `cancelado`). Toda regra de negócio olha o comportamento, nunca o nome do status. Cada comportamento tem um status padrão.
- **SLA por categoria.** Prazo de 1ª resposta e de resolução vêm da categoria (via política de SLA do cliente, com fallback para a padrão). Prioridade só ordena a fila. O relógio pausa nos comportamentos de espera, resolvido e fechado; tudo conta a partir da abertura.
- **Distribuição automática** por setor: menor carga ou maior tempo sem receber (parâmetro da empresa); atendentes ausentes são ignorados.
- **Sem ENUM no banco.** Há dois tipos de tabela de apoio:
  - **Domínio do sistema** (globais, somente leitura, PK `codigo` em texto): `administracao.perfis`, e em `atendimento`: `comportamentos_status`, `regras_distribuicao`, `bases_tempo_sla`, `unidades_tempo`, `situacoes_sla`, `tipos_evento`, `modelos_email`, `status_envio_email`. A lógica compara pelo `codigo`; a interface lê `nome`, `descricao` e `cor` dessas tabelas (não fixe rótulos no código). No TypeScript, declare os códigos como `const` unions em `src/lib/dominios.ts`.
  - **Cadastros da empresa** (com `empresa_id`): `status`, `prioridades` e `canais_origem`, além dos demais cadastros. A prioridade só ordena a fila (`prioridades.ordem`, menor = mais urgente). O canal com `portal = true` é do sistema e não pode ser criado, removido nem desativado.
- **Nota interna** é `mensagens.interna = true` (o mesmo vale para `anexos.interno`).
- **IDs numéricos.** Toda tabela usa `id bigint generated always as identity` (nunca informe o id em insert). `usuarios_internos` e `solicitantes` têm `id` numérico próprio e `user_id uuid` ligando ao Supabase Auth; para saber quem está logado use `user_id = auth.uid()`. Campos de autoria (`mensagens.autor_id`, `anexos.enviado_por`, `chamado_eventos.autor_id`) guardam o uuid do Auth.
- **URLs nunca expõem o id sequencial** (ele é global e revelaria o volume da plataforma). Chamado é acessado pelo número (`/app/chamados/HD-10482`), buscando por `empresa_id + numero` (índice único). Na administração, que só o administrador vê, o id pode aparecer na URL.

## Banco de dados (Supabase)

O banco já está pronto e testado em **`supabase/migrations/20261007000000_inicial.sql`**. **Não recrie nem reescreva** tabelas, funções ou policies:

1. Crie o projeto Supabase na região **São Paulo (sa-east-1)**; rode `supabase init` (mantém a pasta `supabase/migrations`) e `supabase link`.
2. Aplique a migration com `supabase db push`.
3. **Exponha os schemas** `administracao` e `atendimento` na API (Settings > API > Exposed schemas; no projeto local, `[api] schemas = ["administracao", "atendimento"]` em `supabase/config.toml`). **Não** exponha o schema `app` nem deixe nada em `public`.
4. Habilite as extensões `pg_cron` e `pg_net` e crie os agendamentos que estão comentados no fim do arquivo.
5. Gere os tipos: `supabase gen types typescript --linked --schema administracao,atendimento > src/types/database.ts`.
6. Mudanças futuras de banco = **nova migration**, nunca edição da inicial.

**Regras de acesso a dados**

- **Schemas:**
  - `administracao`: núcleo usado por todos os módulos — `empresas`, `super_admins`, `perfis`, `usuarios_internos`, `setores`, `usuario_setores`, `clientes`, `solicitantes`, `produtos`, `cliente_produtos`, `horarios_atendimento`, `feriados` e a RPC `criar_empresa`.
  - `atendimento`: tudo que só existe por causa do chamado — `parametros_empresa`, `categorias`, `politicas_sla`, `prazos_sla`, `cliente_politica_sla`, `status`, `prioridades`, `canais_origem`, `chamados`, `mensagens`, `anexos`, `chamado_eventos`, `fila_emails`, as tabelas de domínio do atendimento e as demais RPCs.
  - `app`: funções internas (RLS, SLA, distribuição). Não exposto; nunca chame do app.
  - Regra de dependência: `atendimento` pode referenciar `administracao`; o contrário não. Módulos futuros (visitas, implantação) ganham schema próprio seguindo a mesma regra.
  - No código, use clientes por schema: `const adm = supabase.schema('administracao')` e `const atd = supabase.schema('atendimento')`; ex.: `atd.from('chamados')`, `atd.rpc('abrir_chamado', {...})`, `adm.from('clientes')`. Centralize em `src/lib/supabase/schemas.ts`.
- **Leitura:** consultas normais com o cliente Supabase do usuário logado. O RLS já filtra empresa, setor, cliente e solicitante. Não duplique esses filtros como "segurança" no código; filtros na aplicação são só para a interface.
- **Escrita em chamados, mensagens, anexos e eventos:** SOMENTE pelas RPCs abaixo. Insert/update direto nessas tabelas é bloqueado pelo banco.
- **Escrita em cadastros e configurações** (setores, produtos, categorias, status, prioridades, canais_origem, políticas, prazos, `cliente_politica_sla`, horários, feriados, clientes, cliente_produtos, usuario_setores, parametros_empresa): insert/update direto pelo administrador; o RLS valida.
- **Criação de usuários** (internos e solicitantes): Server Action com a **service role** chama `auth.admin.inviteUserByEmail` e insere a linha em `usuarios_internos` ou `solicitantes` com `user_id` = id do usuário no Auth (o `id` da tabela é numérico e gerado pelo banco). A service role **nunca** vai para o browser.
- Super admin é inserido manualmente na tabela `super_admins`.

**RPCs disponíveis** — `criar_empresa` está em `administracao`; todas as outras em `atendimento` (`supabase.schema('atendimento').rpc(nome, params)`)

| RPC | Quem | O que faz |
|---|---|---|
| `criar_empresa(p_nome, p_slug, p_prefixo)` | Super admin | Cria empresa com seed: setor Triagem, 7 status padrão, 4 prioridades (Média padrão), 6 canais (Portal fixo), política Padrão, horário seg–sex 08–18 |
| `abrir_chamado(p_produto, p_categoria, p_assunto, p_descricao, p_prioridade, p_anexos, p_solicitante, p_canal, p_relacionado)` | Solicitante ou interno | Abre, calcula prazos, distribui. `p_prioridade` = id (null = padrão). Interno informa `p_solicitante` e `p_canal` (id de canal ativo, não Portal) |
| `responder_chamado(p_chamado, p_corpo, p_interna, p_anexos)` | Ambos | `p_interna = true` = nota interna (só equipe). Registra 1ª resposta e muda status automaticamente |
| `alterar_status(p_chamado, p_status, p_motivo)` | Interno | Motivo obrigatório para cancelar |
| `alterar_prioridade(p_chamado, p_prioridade)` | Interno | `p_prioridade` = id de prioridade ativa da empresa |
| `reclassificar_chamado(p_chamado, p_categoria, p_motivo)` | Interno | Motivo obrigatório; prazos recalculados desde a abertura |
| `reatribuir_chamado(p_chamado, p_atendente, p_motivo)` | Responsável, ou qualquer um se sem responsável; admin sempre | Também é o "Assumir" da fila |
| `transferir_setor(p_chamado, p_setor, p_motivo)` | Responsável ou admin | Volta para distribuição do novo setor |
| `definir_disponibilidade(p_disponivel)` | Interno | Ao voltar, puxa a fila dos seus setores |
| `bloquear_reabertura(p_chamado, p_motivo)` | Interno | |
| `reabrir_chamado(p_chamado, p_motivo)` | Solicitante | Em Resolvido, ou Fechado dentro da janela |
| `avaliar_chamado(p_chamado, p_nota, p_comentario)` | Quem abriu | Nota 1–5; fecha o chamado |
| `cancelar_chamado(p_chamado, p_motivo)` | Interno (com motivo) ou quem abriu | |
| `relatorio_indicadores(p_inicio, p_fim, p_setor, p_cliente, p_produto, p_categoria, p_responsavel)` | Supervisor, admin | Indicadores agregados |
| `servico_reservar_emails(p_limite)` / `servico_concluir_email(p_id, p_erro)` | Service role | Usadas só pela Edge Function de e-mail |

Os erros de regra de negócio vêm como exceção com mensagem em português pronta para exibir ao usuário (toast).

**Anexos (Storage):** bucket privado `anexos`. O cliente faz upload para `{empresa_id}/{auth.uid()}/{uuid aleatório}-{nome}` e passa `[{caminho, nome, tamanho, tipo}]` em `p_anexos`. Download por URL assinada. Limite de 10 MB por arquivo, validado no cliente.

## O que falta construir no banco (novas migrations)

- `relatorio_por_atendente(p_inicio, p_fim, p_setor)`, no mesmo padrão de `relatorio_indicadores` (security invoker, checa perfil): por atendente, chamados atendidos, SLA violado atribuído a ele (`responsavel_violacao_*`), reaberturas, transferências e reclassificações com `aumentou_prazo` (de `chamado_eventos`), CSAT médio.
- Testes de banco com pgTAP cobrindo, no mínimo: soma de minutos úteis com feriado; distribuição por menor carga e por maior tempo; isolamento entre empresas, clientes e setores; nota interna invisível ao solicitante; pausa e retomada de SLA; reclassificação contada desde a abertura; reabertura bloqueada; fechamento automático; fila de e-mails inacessível a usuários.

## Edge Function `enviar-emails`

- Deno, chamada pelo pg_cron a cada minuto, protegida por segredo no header.
- Chama `servico_reservar_emails(20)`, renderiza o modelo (`chamado_aberto`, `resposta_atendente`, `aguardando_solicitante`, `chamado_resolvido`, `fechado_automaticamente`) com os dados em `dados`, envia por serviço transacional (Resend) e chama `servico_concluir_email(id, erro|null)`.
- Remetente: `"<nome da empresa> <notificacoes@DOMINIO_DA_PLATAFORMA>"`. Reply-to configurável por variável de ambiente.
- Todo e-mail tem o botão "Ver chamado" para `{APP_URL}{dados.link_portal}` (ex.: `/portal/chamados/HD-10482`) e o texto "Responda pelo portal; respostas a este e-mail não chegam à equipe."
- Templates em HTML simples, compatíveis com clientes de e-mail, em pt-BR.

## Estrutura de pastas

```
src/
  app/
    (auth)/login, (auth)/recuperar-senha, (auth)/definir-senha
    portal/                    -> solicitante e gerente
      chamados/                -> lista
      chamados/novo/
      chamados/[numero]/       -> ex.: /portal/chamados/HD-10482
    app/                       -> equipe interna
      page.tsx                 -> início (dashboard)
      chamados/                -> lista com filtros
      chamados/novo/           -> abrir em nome do cliente
      chamados/[numero]/       -> ex.: /app/chamados/HD-10482
      relatorios/
      admin/clientes/, admin/clientes/[id]/, admin/produtos/, admin/usuarios/,
      admin/setores/, admin/status/, admin/prioridades/, admin/canais/, admin/categorias/, admin/sla/,
      admin/horarios/, admin/parametros/
    plataforma/empresas/       -> super admin
  components/ui/               -> shadcn/ui
  components/chamados/         -> SlaBadge, StatusBadge, Conversa, Timeline, ...
  lib/supabase/                -> client.ts, server.ts, middleware.ts, admin.ts (service role, server-only), schemas.ts
  lib/sla.ts                   -> formatação de prazos (cálculo fica no banco)
  lib/dominios.ts              -> const unions dos códigos das tabelas de domínio
  types/database.ts
supabase/
  migrations/
  functions/enviar-emails/
```

## Regras de implementação

- `@supabase/ssr` para sessão em Server Components, Server Actions e middleware.
- Middleware: sem sessão → `/login`. Após login, redireciona por perfil: interno → `/app`, solicitante → `/portal`, super admin → `/plataforma`. Bloqueia rotas de outro perfil.
- UI com **shadcn/ui** + lucide-react; formulários com react-hook-form + zod; mensagens e datas em **pt-BR**.
- Datas exibidas no fuso da empresa (`empresas.fuso_horario`), com `date-fns` + `date-fns-tz`.
- **Modal** para cadastros simples e ações rápidas (transferir, reclassificar, bloquear reabertura, avaliar, cancelar). **Tela com URL própria** para detalhe do chamado e detalhe do cliente.
- Tela inicial interna com **Supabase Realtime** em `atendimento.chamados` (`postgres_changes` com `schema: 'atendimento'`) (o RLS filtra o que chega); revalida os três blocos a cada mudança.
- Toda tabela/lista: estado vazio, carregando e erro.
- Responsivo: área interna desktop-first, mas usável no celular; portal mobile-first.
- Componentes visuais fiéis ao protótipo gerado no **Google Stitch** (cores, tipografia, espaçamentos, componentes). Onde o protótipo divergir destes requisitos, os requisitos vencem.

## Ordem de entrega (cada etapa termina com o app rodando)

1. ✅ **Concluída.** Setup: Next.js, Tailwind, shadcn/ui, Supabase, migration, tipos, login, proxy (antigo middleware) e layouts das três áreas.
2. Plataforma: lista e criação de empresas; convite do 1º administrador.
3. Administração: setores, usuários (convite + setores), produtos, clientes (com abas), solicitantes (convite), categorias + prazos, políticas de SLA, horários, feriados, status, prioridades, canais de origem, parâmetros.
4. Portal: abrir chamado (com anexos), lista, detalhe, responder, avaliar, reabrir, cancelar.
5. Área interna: detalhe do chamado com todas as ações, lista com filtros e busca, abrir em nome do cliente, botão presente/ausente.
6. Início em tempo real.
7. Edge Function de e-mail + agendamentos.
8. Relatórios (indicadores + por atendente) com exportação CSV.

## Requisitos funcionais (Fase 1)

### Plataforma e empresas (super admin)

1. O sistema deve permitir ao super admin cadastrar empresas (tenants) com nome, slug, prefixo de protocolo e status ativo/inativo.
2. O sistema deve permitir ao super admin criar o primeiro administrador de cada empresa, enviando convite por e-mail.
3. O sistema deve bloquear o acesso de todos os usuários (internos e solicitantes) de uma empresa desativada.
4. O sistema deve isolar completamente os dados de cada empresa no banco (RLS), sem depender de filtros na aplicação.

### Autenticação e acesso

5. O sistema deve ter um único login (e-mail e senha) para equipe interna e solicitantes, direcionando cada um para sua área conforme o perfil.
6. O sistema deve permitir recuperação de senha por e-mail.
7. O sistema não deve permitir autocadastro: todo usuário entra por convite de um administrador da empresa (ou do super admin).
8. O sistema deve suportar os perfis internos atendente, supervisor e administrador, e os perfis externos solicitante e gerente do cliente.
9. O atendente deve ver apenas chamados dos setores aos quais está vinculado.
10. O supervisor deve ter as mesmas permissões do atendente, mais acesso aos relatórios dos seus setores.
11. O administrador da empresa deve ver todos os chamados da empresa e acessar todas as configurações.
12. O solicitante deve ver apenas os chamados que ele abriu.
13. O gerente do cliente deve ver todos os chamados do seu cliente.
14. Notas internas nunca devem ser visíveis para solicitantes ou gerentes do cliente, garantido por RLS.

### Cadastros

15. O sistema deve permitir cadastrar setores internos da empresa, com nome e status ativo/inativo.
16. O sistema deve permitir indicar um setor padrão de triagem por empresa.
17. O sistema deve permitir cadastrar usuários internos com nome, e-mail, perfil e um ou mais setores vinculados.
18. O sistema deve permitir cadastrar produtos (sistemas vendidos pela empresa), com setor responsável opcional.
19. O sistema deve permitir cadastrar clientes com nome, documento (CNPJ/CPF), contato e status ativo/inativo.
20. O sistema deve permitir registrar quais produtos cada cliente contratou.
21. O sistema deve permitir cadastrar solicitantes vinculados a um cliente, com indicação de gerente do cliente.
22. O sistema deve permitir vincular uma política de SLA específica a um cliente.
23. O detalhe do cliente deve ter tela própria com abas: dados, solicitantes, produtos contratados e política de SLA.

### Status e comportamentos

24. O sistema deve oferecer 7 comportamentos fixos: Novo, Em andamento, Aguardando solicitante, Aguardando terceiro, Resolvido, Fechado e Cancelado.
25. O sistema deve permitir à empresa criar, renomear, ordenar, colorir e desativar quantos status quiser.
26. Cada status deve obrigatoriamente estar ligado a um comportamento; a empresa não pode criar comportamentos novos.
27. Cada comportamento deve ter exatamente um status padrão, usado nas transições automáticas do sistema.
28. O sistema deve impedir desativar um status padrão ou um status em uso por chamados abertos.
29. O sistema deve criar automaticamente um status padrão para cada comportamento ao criar uma empresa.
30. O sistema deve permitir qualquer transição entre status, exceto sair de um status de comportamento Fechado ou Cancelado sem passar pela reabertura.

### Categorias e SLA

31. O sistema deve permitir cadastrar categorias de chamado com nome, setor responsável opcional e status ativo/inativo.
32. O sistema deve permitir cadastrar políticas de SLA com nome e base de tempo (horário comercial ou tempo corrido).
33. Cada política de SLA deve definir, por categoria, o prazo de 1ª resposta e o prazo de resolução, em minutos.
34. O sistema deve exigir exatamente uma política de SLA padrão por empresa.
35. O sistema deve aplicar a política do cliente quando existir; caso contrário, a política padrão.
36. Se a política do cliente não tiver prazo para a categoria do chamado, o sistema deve usar o prazo da política padrão.
37. O sistema deve permitir cadastrar o horário de atendimento da empresa por dia da semana (início e fim).
38. O sistema deve permitir cadastrar feriados da empresa (data e descrição).

### Parâmetros da empresa

39. O sistema deve permitir configurar a regra de distribuição: menor carga ou maior tempo sem receber chamado.
40. O sistema deve permitir configurar quantos dias um chamado fica em Resolvido antes do fechamento automático.
41. O sistema deve permitir configurar quantos dias após o fechamento o solicitante pode reabrir o chamado.
42. O sistema deve permitir configurar a antecedência do aviso de SLA, com valor e unidade (horas ou dias).
43. O sistema deve permitir configurar o prefixo do número de protocolo (ex.: HD) e cadastrar os canais de origem de chamados.

### Abertura de chamado

44. O solicitante deve poder abrir chamado pelo portal informando produto, categoria, assunto, descrição, prioridade e anexos.
45. O campo produto deve listar apenas os produtos contratados pelo cliente do solicitante.
46. O atendente deve poder abrir chamado em nome de um solicitante, informando o canal de origem entre os canais cadastrados pela empresa (ex.: telefone, e-mail, presencial); o canal Portal é fixo e usado nas aberturas pelo portal.
47. O sistema deve gerar número de protocolo sequencial por empresa (ex.: HD-10482) e exibi-lo ao solicitante.
48. O sistema deve definir o setor do chamado na abertura: setor da categoria; se não houver, setor do produto; se não houver, setor de triagem.
49. O sistema deve calcular e gravar os vencimentos de 1ª resposta e de resolução no momento da abertura.
50. O sistema deve permitir à empresa cadastrar suas prioridades (nome, cor, ordem e uma padrão); a prioridade só ordena a fila e não altera prazos.

### Distribuição automática

51. O sistema deve atribuir automaticamente o chamado novo a um atendente disponível, vinculado ao setor do chamado.
52. Na regra menor carga, o sistema deve escolher o atendente com menos chamados atribuídos em comportamentos não finais.
53. Na regra maior tempo sem receber, o sistema deve escolher o atendente cuja última atribuição é a mais antiga.
54. Em caso de empate, o sistema deve escolher pelo critério da outra regra e, persistindo, pelo nome.
55. Se não houver atendente disponível no setor, o chamado deve ficar na fila sem responsável.
56. O atendente deve poder se marcar como presente ou ausente por um botão no cabeçalho; ausentes não recebem chamados.
57. Ao um atendente ficar disponível, o sistema deve distribuir os chamados sem responsável do seu setor, por ordem de vencimento.

### Atendimento

58. O atendente deve poder responder publicamente ao solicitante e registrar notas internas.
59. A 1ª resposta deve ser registrada na primeira mensagem pública de um usuário interno.
60. Ao registrar a 1ª resposta em um chamado no comportamento Novo, o sistema deve mudar para o status padrão de Em andamento.
61. O atendente deve poder alterar status, prioridade e categoria do chamado.
62. O atendente deve poder anexar arquivos às mensagens; anexos de notas internas seguem a mesma restrição de visibilidade.
63. O solicitante deve poder responder ao chamado e anexar arquivos pelo portal.
64. Quando o solicitante responder um chamado em Aguardando solicitante, o sistema deve mudar para o status padrão de Em andamento.
65. O atendente ou o solicitante deve poder cancelar o chamado; o atendente informando motivo.

### Classificação e reclassificação

66. Ao alterar a categoria, o sistema deve recalcular os vencimentos sempre a partir da data de abertura, não da data da alteração.
67. Toda reclassificação deve registrar autor, data, categoria anterior, categoria nova e motivo obrigatório.
68. O sistema deve sinalizar reclassificações que aumentaram o prazo de resolução.

### Transferência e reatribuição

69. O atendente deve poder reatribuir seus chamados a outro atendente do mesmo setor.
70. O atendente deve poder transferir seus chamados para outro setor; o chamado entra na distribuição automática do novo setor.
71. O administrador deve poder reatribuir ou transferir qualquer chamado.
72. Toda transferência deve registrar origem, destino, autor, data e motivo opcional.

### SLA

73. O sistema deve calcular o SLA por uma única função no banco, usada por telas, relatórios e jobs.
74. Em políticas de horário comercial, o SLA deve contar apenas o horário de atendimento, excluindo feriados.
75. O SLA deve pausar enquanto o chamado estiver em status de comportamento Aguardando solicitante, Aguardando terceiro, Resolvido ou Fechado.
76. Ao sair de uma pausa, o sistema deve recalcular o vencimento somando o tempo pausado.
77. O sistema deve classificar cada chamado em: dentro do prazo, próximo do vencimento (conforme a antecedência configurada) ou vencido.
78. O sistema deve registrar o SLA vencido contra o atendente responsável no momento do vencimento.
79. Um job agendado no banco deve marcar chamados vencidos e próximos do vencimento a cada poucos minutos.

### Encerramento, avaliação e reabertura

80. Ao mudar para um status de comportamento Resolvido, o sistema deve enviar e-mail ao solicitante com link para avaliar.
81. O solicitante deve poder avaliar o atendimento com nota de 1 a 5 e comentário opcional.
82. Ao avaliar, o chamado deve ir para o status padrão de Fechado.
83. Um job agendado deve fechar automaticamente chamados em Resolvido há mais dias que o configurado.
84. O solicitante deve poder reabrir o chamado enquanto estiver em Resolvido, ou em até X dias após o fechamento (parâmetro).
85. Ao reabrir, o chamado deve voltar para o status padrão de Em andamento, com o mesmo responsável, se ainda disponível.
86. O atendente deve poder bloquear a reabertura de um chamado, com motivo obrigatório; o bloqueio prevalece sobre a janela.
87. Após o fim da janela ou com reabertura bloqueada, o portal deve oferecer abrir novo chamado vinculado ao anterior.
88. O sistema deve contar as reaberturas de cada chamado.

### Histórico e auditoria

89. O sistema deve registrar em histórico imutável todo evento do chamado: criação, mudança de status, categoria, prioridade, setor e responsável, mensagens, pausas, reabertura, bloqueio, avaliação e fechamento.
90. O histórico deve guardar autor, data e valores anterior e novo.
91. O detalhe do chamado deve exibir o histórico em linha do tempo.

### Tela inicial e listas (equipe interna)

92. A tela inicial do atendente deve mostrar, nesta ordem: meus chamados; próximos do vencimento e vencidos nos meus setores; fila sem responsável.
93. Meus chamados deve ser ordenado por prioridade e, dentro da prioridade, pelo vencimento mais próximo.
94. A tela inicial deve se atualizar automaticamente em tempo real, sem recarregar a página.
95. O sistema deve ter lista de chamados com filtros por status, comportamento, setor, cliente, produto, categoria, prioridade, responsável, situação de SLA e período.
96. O sistema deve permitir busca por texto no protocolo, assunto e descrição.
97. As listas devem destacar visualmente a situação de SLA (dentro do prazo, próximo, vencido).
98. O detalhe do chamado deve ter URL própria, compartilhável e acessível pelo link do e-mail.

### Portal do solicitante

99. O portal deve listar os chamados do solicitante (ou do cliente, para o gerente), com filtro por status.
100. O detalhe do chamado no portal deve mostrar conversa pública, status, anexos e ações de avaliar e reabrir.

### Notificações por e-mail (somente solicitante)

101. O sistema deve enviar e-mail ao solicitante em: chamado aberto (com protocolo), nova resposta pública, mudança para Aguardando solicitante, resolvido (com link de avaliação) e fechamento automático.
102. Todo e-mail deve ter botão que leva direto ao chamado no portal e orientação para responder pelo portal.
103. Os e-mails devem ser enviados por domínio da plataforma, com o nome da empresa no remetente.
104. O envio deve usar fila no banco com novas tentativas em caso de falha, independente da disponibilidade da VPS.
105. A equipe interna não recebe e-mails na Fase 1.

### Relatórios (supervisor e administrador)

106. O sistema deve exibir volume de chamados abertos, resolvidos e fechados por período.
107. O sistema deve exibir percentual de SLA cumprido e violado, separando 1ª resposta e resolução.
108. O sistema deve exibir tempo médio de 1ª resposta e de resolução.
109. O sistema deve exibir CSAT médio e taxa de avaliações respondidas.
110. O sistema deve exibir reaberturas, transferências e reclassificações que aumentaram o prazo, por atendente.
111. Os relatórios devem ser filtráveis por período, setor, cliente, produto, categoria e atendente.
112. O supervisor deve ver relatórios apenas dos seus setores; o administrador, de toda a empresa.
113. O sistema deve permitir exportar os dados dos relatórios em CSV.

### Interface

114. O sistema deve ser 100% web e responsivo, utilizável no celular.
115. Cadastros simples e ações rápidas (transferir, reclassificar, bloquear reabertura, avaliar) devem usar modal.
116. Chamado e cliente devem ter telas com URL própria.

---

A etapa 1 já está pronta neste repositório (leia `CLAUDE.md` e `README.md`). Continue pela **etapa 2**.

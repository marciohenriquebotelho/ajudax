# Requisitos — Módulo de Frota

Controle dos veículos da empresa e das vistorias de viagem (saída e retorno),
baseado na "Ficha Técnica — Vistoria Veicular" usada hoje em papel. O módulo
ganha schema próprio (`frotas`), depende de `administracao` e, no único ponto de
integração, referencia `atendimento.chamados`. Segue as mesmas regras do projeto:
multi-tenant por `empresa_id`, isolamento por RLS, IDs `bigint`, sem ENUM,
migrations append-only.

> **Estado:** implementado (veículos, trâmite inicial, vistoria de viagem com
> checklist e fotos, vínculo com o chamado). Migrations: `20261120150000_frota.sql`
> e `20261215120000_frota_ajustes.sql`.

## Objetivo

- Cadastrar os veículos da empresa (próprios e alugados).
- Registrar a vistoria de **retirada** (saída para viagem), preenchida pelo
  colaborador, e a **conferência de entrega** (retorno), preenchida pelo gestor.
- Guardar fotos do veículo (trâmite inicial no cadastro e avarias nas vistorias).
- Vincular cada vistoria ao chamado que originou a visita, de forma que dê para
  entender de qual atendimento aquela viagem veio.
- Frota é um item próprio do menu lateral da área interna.

## Conceitos

- **Veículo próprio:** usado com frequência; passa por vistoria e tem trâmite
  inicial com fotos no cadastro.
- **Veículo alugado:** entra na frota apenas como cadastro; **não** faz vistoria.
- **Trâmite inicial:** registro do estado do veículo no momento em que ele entra
  na frota (checklist + observações + fotos). Linha de base para comparar depois.
- **Vistoria de viagem:** a ficha é preenchida **na volta da viagem**, numa única vez, cobrindo tanto os dados de saída (motorista, odômetro inicial, município, chamado) quanto os de retorno (odômetro final, conferência do gestor). O sistema não acompanha a viagem em tempo real.
- **Checklist:** 10 itens, cada um avaliado como *Regular* ou *Alterado*.
- **Motorista e gestor:** sempre usuários internos cadastrados, escolhidos numa lista.
- **Assinaturas:** do gestor e de quem retirou o veículo (o motorista).

## Modelo de dados proposto (schema `frotas`)

### `frotas.veiculos`
Cadastro do veículo. Escrita direta com RLS (igual a `administracao.produtos`).

| Campo | Tipo | Observação |
|---|---|---|
| id | bigint identity | PK |
| empresa_id | bigint | FK `administracao.empresas` |
| placa | text | obrigatória, única por empresa |
| modelo | text | obrigatório |
| marca | text | opcional |
| ano | int | opcional |
| cor | text | opcional |
| renavam | text | opcional |
| proprio | boolean | `true` = próprio (faz vistoria); `false` = alugado |
| ativo | boolean | padrão `true` |
| criado_em | timestamptz | |

### `frotas.itens_vistoria` (domínio global, somente leitura)
Os 10 itens do checklist. `codigo` text PK, `nome`, `ordem`.
Sementes: `farol`, `fluido_radiador`, `vidros`, `lanterna`, `combustivel`,
`oleo`, `pneu`, `conservacao_interior`, `conservacao_exterior`, `lataria`.

### `frotas.vistorias`
Uma vistoria, registrada na volta da viagem. `tipo` separa o trâmite inicial
(feito no cadastro do veículo) da vistoria de viagem.

| Campo | Tipo | Bloco | Observação |
|---|---|---|---|
| id | bigint identity | | PK |
| empresa_id | bigint | | FK empresas |
| veiculo_id | bigint | | FK `frotas.veiculos` (empresa_id, id) |
| tipo | text | | domínio: `inicial` \| `viagem` |
| motorista_id | bigint | saída | FK `usuarios_internos`; quem retirou/assina |
| retirada_em | timestamptz | saída | data/hora de retirada |
| devolvido_em | timestamptz | retorno | data/hora de devolução |
| municipio_visitado | text | saída | |
| odometro_inicial | int | saída | km |
| odometro_final | int | retorno | km; não pode ser menor que o inicial |
| documento_regular | boolean | saída | situação do documento |
| chamado_id | bigint | saída | FK `atendimento.chamados` (empresa_id, id), anulável |
| obs_retirada | text | saída | |
| gestor_id | bigint | conferência | FK `usuarios_internos`; quem confere/assina |
| analise_em | timestamptz | conferência | data/hora da análise |
| situacao_condizente | boolean | conferência | |
| apto_proxima | boolean | conferência | apto para próxima viagem |
| combustivel_adequado | boolean | conferência | |
| obs_entrega | text | conferência | |
| ocupacao | text | | cargo/função do motorista |
| criado_em | timestamptz | | |

Como a ficha é preenchida de uma vez na volta, todos os campos entram num
formulário só; os "blocos" acima são apenas a organização visual da tela.
As assinaturas (gestor e motorista) ficam registradas por `gestor_id` e
`motorista_id`; captura de assinatura em imagem fica como melhoria futura, se
necessário.

### `frotas.vistoria_avaliacoes`
Nota de cada item numa vistoria. `(vistoria_id, item_codigo)` único.

| Campo | Tipo | Observação |
|---|---|---|
| vistoria_id | bigint | FK `frotas.vistorias` |
| item_codigo | text | FK `frotas.itens_vistoria` |
| situacao | text | domínio: `regular` \| `alterado` |
| observacao | text | opcional (detalhe da avaria) |

### `frotas.anexos` + Storage
Fotos do trâmite inicial e das avarias. Espelha os anexos de chamado: arquivo no
Storage (bucket `frota`), metadados na tabela, caminho começando pelo
`empresa_id`, RLS liberando apenas a empresa do usuário.

| Campo | Tipo | Observação |
|---|---|---|
| id | bigint identity | PK |
| empresa_id | bigint | FK empresas |
| veiculo_id | bigint | anulável (foto do veículo/trâmite inicial) |
| vistoria_id | bigint | anulável (foto de avaria na vistoria) |
| caminho | text | caminho no Storage |
| nome_original | text | |
| criado_em | timestamptz | |

## Regras

### Veículos
1. O cadastro do veículo exige placa (única por empresa) e modelo; os demais campos são opcionais.
2. Ao marcar um veículo como **alugado**, o sistema não oferece vistoria nem trâmite inicial para ele.
3. Ao cadastrar um veículo **próprio**, o sistema deve permitir registrar o trâmite inicial (checklist + observações + fotos) logo em seguida.
4. Um veículo com vistorias vinculadas não pode ser excluído; apenas inativado.

### Vistoria de viagem (preenchida na volta)
5. A vistoria de viagem é registrada no retorno, numa ficha única que cobre a saída e a conferência.
6. O bloco de saída registra: motorista (quem retirou), data/hora de retirada, município visitado, odômetro inicial, situação do documento, cargo/função (ocupação) e observações.
7. A vistoria inclui o checklist dos 10 itens, cada um como Regular ou Alterado; um item Alterado deve aceitar uma observação.
8. O bloco de saída pode informar o chamado que gerou a visita; ao informar, a vistoria fica vinculada àquele chamado.
9. O bloco de conferência registra: gestor responsável, data/hora da análise, situação condizente (sim/não), odômetro final, veículo apto para próxima viagem (sim/não), nível de combustível adequado (sim/não) e observações de entrega.
10. O odômetro final não pode ser menor que o inicial.
11. Motorista e gestor são sempre usuários internos cadastrados, escolhidos numa lista; os dois constam como assinantes da ficha.

### Vínculo com o chamado
13. O vínculo é um campo na vistoria que aponta para um chamado existente da mesma empresa.
14. A tela do chamado deve indicar que existe uma vistoria vinculada (visão simples: link dos dois lados, sem alterar o fluxo do chamado).

### Fotos
15. O trâmite inicial e cada vistoria podem ter fotos anexadas (avarias, estado do veículo).
16. As fotos seguem o mesmo isolamento por empresa dos anexos de chamado.

### Interface
17. Frota é um item do menu lateral da área interna.
18. Cadastro de veículo e registro de vistoria usam modal ou tela própria, conforme o tamanho do formulário (a vistoria é longa; provavelmente tela própria).
19. Situação de Regular/Alterado e de status usam os tokens de cor do design system, nunca cores soltas.

## Fases de entrega

1. **Veículos:** cadastro (próprio/alugado), listagem, trâmite inicial com fotos.
2. **Retirada:** vistoria de saída com checklist, odômetro inicial e chamado vinculado.
3. **Entrega:** conferência de retorno, odômetro final e fechamento da vistoria.
4. **Integração:** indicação da vistoria na tela do chamado.

## Decisões fechadas

- **Motorista e gestor:** sempre usuários internos cadastrados, escolhidos numa lista.
- **Ocupação:** o cargo/função do motorista.
- **Quem usa a Frota:** quem viaja (usuários internos); o item fica visível para todos os perfis internos.
- **Assinaturas:** do gestor e do motorista; registradas por `gestor_id` e `motorista_id`. Captura de assinatura em imagem é melhoria futura.
- **Momento da ficha:** preenchida só na volta da viagem, numa ficha única.

## Passos de instalação (para o Márcio)

1. Aplicar a migration do módulo (`supabase/migrations/..._frota.sql`).
2. No painel do Supabase, **Settings > API > Exposed schemas**: adicionar `frotas`.
3. Regenerar os tipos incluindo o schema novo:
   `supabase gen types typescript --linked --schema administracao,atendimento,frotas > src/types/database.ts`
   (ajustar também o script `db:tipos` no `package.json`).
4. Criar o bucket `frota` no Storage (as policies vêm na migration).

-- Ciclo do chamado: 1ª resposta, pausa/retomada de SLA, reclassificação,
-- conclusão, avaliação, reabertura, bloqueio e janela de reabertura
begin;
\ir fixture.psql
select plan(19);

set local role authenticated;
select testes.abrir('C1', 'SOL1');

-- 1ª resposta muda Novo -> Em andamento
select testes.como('AT2');
select atendimento.responder_chamado(testes.idv('C1'), 'Olá, estou verificando.');
select ok((select primeira_resposta_em is not null from atendimento.chamados where id = testes.idv('C1')),
  '1ª resposta registrada na primeira mensagem pública da equipe');
select is((select comportamento from atendimento.chamados where id = testes.idv('C1')), 'em_andamento',
  'com a 1ª resposta, vai para o status padrão de Em andamento');

-- Pausa
select atendimento.alterar_status(testes.idv('C1'),
  (select id from atendimento.status where empresa_id = testes.idv('E1') and comportamento = 'aguardando_solicitante'));
select ok((select sla_pausado_desde is not null from atendimento.chamados where id = testes.idv('C1')),
  'aguardando solicitante pausa o relógio');
select is((select situacao_sla from atendimento.chamados where id = testes.idv('C1')), 'pausado', 'situação de SLA = pausado');

-- Simula 2 h de pausa e retoma pela resposta do solicitante
reset role;
update atendimento.chamados set sla_pausado_desde = now() - interval '2 hours' where id = testes.idv('C1');
create temp table antes as select vence_resolucao_em from atendimento.chamados where id = testes.idv('C1');
grant select on antes to authenticated;
set local role authenticated;
select testes.como('SOL1');
select atendimento.responder_chamado(testes.idv('C1'), 'Segue o print.');
select is((select comportamento from atendimento.chamados where id = testes.idv('C1')), 'em_andamento',
  'resposta do solicitante volta para Em andamento');
select ok((select sla_pausado_desde is null and sla_minutos_pausados between 119 and 121
           from atendimento.chamados where id = testes.idv('C1')),
  'ao retomar, soma o tempo pausado (≈120 min)');
select ok((select c.vence_resolucao_em > a.vence_resolucao_em + interval '119 minutes'
           from atendimento.chamados c, antes a where c.id = testes.idv('C1')),
  'vencimento recalculado somando o tempo pausado');

-- Reclassificação: novos prazos contados desde a abertura
select testes.como('AT2');
select atendimento.reclassificar_chamado(testes.idv('C1'), testes.idv('MELHORIA'), 'Na verdade é melhoria');
reset role;  -- app.sla_somar é interna (não exposta a authenticated)
select is(
  (select vence_resolucao_em from atendimento.chamados where id = testes.idv('C1')),
  (select app.sla_somar(empresa_id, base_tempo_sla, aberto_em, 4200 + sla_minutos_pausados)
     from atendimento.chamados where id = testes.idv('C1')),
  'reclassificação recalcula o vencimento a partir da abertura (não de agora)'
);
set local role authenticated;
select testes.como('AT2');
select ok(exists(select 1 from atendimento.chamado_eventos
                  where chamado_id = testes.idv('C1') and tipo = 'categoria_alterada'
                    and (para ->> 'aumentou_prazo')::boolean and motivo = 'Na verdade é melhoria'),
  'reclassificação registrada com motivo e sinalizada como aumento de prazo');
select throws_ok(
  format('select atendimento.reclassificar_chamado(%s, %s, %L)', testes.idv('C1'), testes.idv('SIMPLES'), ''),
  'P0001', 'Informe o motivo da reclassificação', 'motivo da reclassificação é obrigatório'
);

-- Conclusão, avaliação e reabertura
select atendimento.alterar_status(testes.idv('C1'),
  (select id from atendimento.status where empresa_id = testes.idv('E1') and comportamento = 'concluido'));
select ok(exists(select 1 from atendimento.chamados where id = testes.idv('C1')
                 and situacao_sla = 'encerrado' and concluido_em is not null),
  'concluído para o relógio e registra a data de conclusão');
reset role;  -- a fila de e-mails é fechada para usuários
select ok(exists(select 1 from atendimento.fila_emails where chamado_id = testes.idv('C1') and modelo = 'chamado_concluido'),
  'e-mail de chamado concluído enfileirado');
set local role authenticated;
select testes.como('SOL1');
select throws_ok(
  format('select atendimento.responder_chamado(%s, %L)', testes.idv('C1'), 'Ainda com erro'),
  'P0001', 'Chamado concluído. Use a opção Reabrir se o problema continua.',
  'solicitante não responde chamado concluído sem reabrir'
);
select atendimento.avaliar_chamado(testes.idv('C1'), 4, 'Bom');
select ok((select comportamento = 'concluido' and avaliacao_nota = 4 from atendimento.chamados where id = testes.idv('C1')),
  'avaliar registra a nota e mantém o chamado concluído');
select atendimento.reabrir_chamado(testes.idv('C1'), 'Voltou a dar erro');
select ok((select comportamento = 'em_andamento' and reaberturas = 1 and avaliacao_nota is null
           from atendimento.chamados where id = testes.idv('C1')),
  'reabertura dentro da janela volta para Em andamento e conta a reabertura');

-- Bloqueio de reabertura prevalece sobre a janela
select testes.como('AT2');
select atendimento.bloquear_reabertura(testes.idv('C1'), 'Cliente reabre sem testar');
select atendimento.alterar_status(testes.idv('C1'),
  (select id from atendimento.status where empresa_id = testes.idv('E1') and comportamento = 'concluido'));
select testes.como('SOL1');
select throws_ok(
  format('select atendimento.reabrir_chamado(%s, %L)', testes.idv('C1'), 'de novo'),
  'P0001', 'Este chamado não pode ser reaberto. Abra um novo chamado vinculado a ele.',
  'reabertura bloqueada impede reabrir'
);
select ok((select pode_reabrir = false and pode_abrir_vinculado from atendimento.acoes_chamado(testes.idv('C1'))),
  'com reabertura bloqueada, o portal oferece abrir chamado vinculado em vez de reabrir');

-- Janela de reabertura conta a partir da conclusão
reset role;
update atendimento.chamados set reabertura_bloqueada = false, concluido_em = now() - interval '30 days'
  where id = testes.idv('C1');
set local role authenticated;
select testes.como('SOL1');
select throws_ok(
  format('select atendimento.reabrir_chamado(%s, %L)', testes.idv('C1'), 'tarde demais'),
  'P0001', 'Prazo de reabertura encerrado. Abra um novo chamado vinculado a este.',
  'fora da janela (dias após concluir) não reabre'
);
select ok((select pode_reabrir = false and pode_abrir_vinculado from atendimento.acoes_chamado(testes.idv('C1'))),
  'fora da janela, o portal oferece abrir chamado vinculado');

select * from finish();
rollback;

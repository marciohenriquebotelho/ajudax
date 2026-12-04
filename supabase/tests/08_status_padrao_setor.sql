-- Status padrão por setor: aplicado ao transferir o chamado
begin;
\ir fixture.psql
select plan(6);

set local role authenticated;
select testes.abrir('C1', 'SOL1');

-- Só o administrador configura, e só com status de atendimento em curso
select testes.como('AT1');
select throws_ok(
  format('insert into atendimento.setor_status_padrao (empresa_id, setor_id, status_id) values (%s, %s, (select id from atendimento.status where empresa_id = %s and comportamento = %L))',
         testes.idv('E1'), testes.idv('DEV'), testes.idv('E1'), 'aguardando_solicitante'),
  '42501', null, 'atendente não configura o status padrão do setor'
);
select testes.como('ADM');
select throws_ok(
  format('insert into atendimento.setor_status_padrao (empresa_id, setor_id, status_id) values (%s, %s, (select id from atendimento.status where empresa_id = %s and comportamento = %L))',
         testes.idv('E1'), testes.idv('DEV'), testes.idv('E1'), 'concluido'),
  'P0001', 'Escolha um status ativo de atendimento em curso (não concluído nem cancelado)',
  'status padrão não pode encerrar o chamado'
);
insert into atendimento.setor_status_padrao (empresa_id, setor_id, status_id)
  values (testes.idv('E1'), testes.idv('DEV'),
          (select id from atendimento.status where empresa_id = testes.idv('E1') and comportamento = 'aguardando_solicitante'));

-- Transferir para o setor com padrão aplica o status
select atendimento.transferir_setor(testes.idv('C1'), testes.idv('DEV'), 'Precisa de desenvolvimento');
select is((select comportamento from atendimento.chamados where id = testes.idv('C1')), 'aguardando_solicitante',
  'ao entrar no setor, o chamado recebe o status padrão dele');
select ok(exists(select 1 from atendimento.chamado_eventos
                 where chamado_id = testes.idv('C1') and tipo = 'status_alterado'
                   and motivo = 'Precisa de desenvolvimento'),
  'a troca de status fica no histórico com o motivo da transferência');

-- Setor sem padrão mantém o status
select atendimento.transferir_setor(testes.idv('C1'), testes.idv('SUPORTE'), 'Voltou para o suporte');
select is((select comportamento from atendimento.chamados where id = testes.idv('C1')), 'aguardando_solicitante',
  'setor sem status padrão não muda o status');

-- Chamado concluído não muda de status ao ser transferido
select atendimento.alterar_status(testes.idv('C1'),
  (select id from atendimento.status where empresa_id = testes.idv('E1') and comportamento = 'concluido'));
select atendimento.transferir_setor(testes.idv('C1'), testes.idv('DEV'), 'Ajuste de setor');
select is((select comportamento from atendimento.chamados where id = testes.idv('C1')), 'concluido',
  'chamado concluído mantém o status mesmo indo para setor com padrão');

select * from finish();
rollback;

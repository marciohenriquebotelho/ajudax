-- Distribuição automática: menor carga, maior tempo sem receber, ausentes e fila
begin;
\ir fixture.psql
select plan(9);

set local role authenticated;

-- Menor carga (padrão). Empate de carga e sem atribuição anterior: pelo nome (Ana).
select testes.abrir('C1', 'SOL1');
select is((select responsavel_id from atendimento.chamados where id = testes.idv('C1')), testes.idv('AT2'),
  'menor carga, empate: desempata pelo nome (Ana)');

select testes.abrir('C2', 'SOL2');
select is((select responsavel_id from atendimento.chamados where id = testes.idv('C2')), testes.idv('AT1'),
  'menor carga: Bruno tem 0 chamados e Ana 1');

select testes.abrir('C3', 'SOL1');
select is((select responsavel_id from atendimento.chamados where id = testes.idv('C3')), testes.idv('AT2'),
  'menor carga empatada (1 x 1): desempata pela outra regra e pelo nome (Ana)');

-- Maior tempo sem receber: Bruno recebeu há mais tempo, mesmo com mais carga
reset role;
update atendimento.parametros_empresa set regra_distribuicao = 'maior_tempo_sem_receber' where empresa_id = testes.idv('E1');
update administracao.usuarios_internos set ultima_atribuicao_em = now() - interval '1 hour' where id = testes.idv('AT2');
update administracao.usuarios_internos set ultima_atribuicao_em = now() - interval '3 hours' where id = testes.idv('AT1');
set local role authenticated;
select testes.abrir('C4', 'SOL1');
select is((select responsavel_id from atendimento.chamados where id = testes.idv('C4')), testes.idv('AT1'),
  'maior tempo sem receber: vai para quem recebeu há mais tempo (Bruno)');
select testes.abrir('C5', 'SOL2');
select is((select responsavel_id from atendimento.chamados where id = testes.idv('C5')), testes.idv('AT2'),
  'maior tempo sem receber: em seguida, Ana');

-- Ausentes não recebem
select testes.como('AT1');
select atendimento.definir_disponibilidade(false);
select testes.abrir('C6', 'SOL1');
select is((select responsavel_id from atendimento.chamados where id = testes.idv('C6')), testes.idv('AT2'),
  'atendente ausente é ignorado');

-- Sem ninguém disponível no setor: fica na fila sem responsável
select testes.como('AT2');
select atendimento.definir_disponibilidade(false);
select testes.abrir('C7', 'SOL2');
select testes.abrir('C8', 'SOL1', 'MELHORIA');
select testes.como('ADM');
select is((select count(*) from atendimento.chamados where id in (testes.idv('C7'), testes.idv('C8')) and responsavel_id is null)::int, 2,
  'sem atendente disponível, o chamado fica na fila');

-- Ao voltar, o atendente puxa a fila do setor por ordem de vencimento
select testes.como('AT1');
select atendimento.definir_disponibilidade(true);
select is((select responsavel_id from atendimento.chamados where id = testes.idv('C7')), testes.idv('AT1'),
  'ao ficar disponível, recebe os chamados sem responsável do setor');
select is((select count(*) from atendimento.chamados where responsavel_id is null
             and comportamento not in ('concluido', 'cancelado'))::int, 0,
  'a fila do setor foi toda distribuída');

select * from finish();
rollback;

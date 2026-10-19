-- Corresponsáveis no chamado e cards do painel personalizável
begin;
\ir fixture.psql
select plan(12);

set local role authenticated;
select testes.abrir('C1', 'SOL1');   -- vai para Ana (Suporte)

-- Sara (Desenvolvimento) não vê o chamado do Suporte...
select testes.como('SUP');
select is((select count(*) from atendimento.chamados where id = testes.idv('C1'))::int, 0,
  'antes: interno de outro setor não vê o chamado');

-- ...até Ana incluí-la como corresponsável
select testes.como('AT2');
select atendimento.adicionar_responsavel(testes.idv('C1'), testes.idv('SUP'));
select ok(exists(select 1 from atendimento.chamado_eventos where chamado_id = testes.idv('C1') and tipo = 'responsavel_adicionado'),
  'inclusão de corresponsável fica no histórico');
select throws_ok(
  format('select atendimento.adicionar_responsavel(%s, %s)', testes.idv('C1'), testes.idv('SUP')),
  'P0001', 'Esta pessoa já é corresponsável pelo chamado', 'não duplica corresponsável'
);

select testes.como('SUP');
select is((select count(*) from atendimento.chamados where id = testes.idv('C1'))::int, 1,
  'corresponsável vê o chamado mesmo fora do setor');
select lives_ok(
  format('select atendimento.responder_chamado(%s, %L)', testes.idv('C1'), 'Assumindo a parte de desenvolvimento.'),
  'corresponsável responde o chamado'
);
select is((select responsavel_id from atendimento.chamados where id = testes.idv('C1')), testes.idv('AT2'),
  'o principal continua sendo Ana');

-- Bruno é do setor, mas não é responsável: não mexe nos responsáveis
select testes.como('AT1');
select throws_ok(
  format('select atendimento.adicionar_responsavel(%s, %s)', testes.idv('C1'), testes.idv('AT1')),
  'P0001', null, 'quem não é responsável não inclui corresponsáveis'
);

-- Remoção tira a visibilidade de quem é de outro setor
select testes.como('AT2');
select atendimento.remover_responsavel(testes.idv('C1'), testes.idv('SUP'));
select testes.como('SUP');
select is((select count(*) from atendimento.chamados where id = testes.idv('C1'))::int, 0,
  'removido, deixa de ver o chamado');

-- Escrita direta bloqueada
select throws_ok(
  format('insert into atendimento.chamado_responsaveis (empresa_id, chamado_id, usuario_id) values (%s, %s, %s)',
         testes.idv('E1'), testes.idv('C1'), testes.idv('SUP')),
  '42501', null, 'corresponsáveis só mudam pelas RPCs'
);

-- Cards do painel: cada pessoa só vê e edita os próprios
select testes.como('ADM');
insert into atendimento.paineis_cards (empresa_id, usuario_id, nome, filtros, colunas)
values (testes.idv('E1'), testes.idv('ADM'), 'Urgentes da Clínica A', '{"cliente": "1"}', '{status,sla}');
select is((select count(*) from atendimento.paineis_cards)::int, 1, 'dono vê o próprio card');

select testes.como('AT1');
select is((select count(*) from atendimento.paineis_cards)::int, 0, 'outra pessoa não vê o card');
select throws_ok(
  format('insert into atendimento.paineis_cards (empresa_id, usuario_id, nome) values (%s, %s, %L)',
         testes.idv('E1'), testes.idv('ADM'), 'Intruso'),
  '42501', null, 'não cria card em nome de outra pessoa'
);

select * from finish();
rollback;

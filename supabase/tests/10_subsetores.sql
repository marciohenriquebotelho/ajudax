-- Setores e subsetores: dois níveis, pai inclui os filhos
begin;
\ir fixture.psql
select plan(10);

-- Suporte ganha os subsetores Receptivo e Implantação; Bruno (AT1) sai do
-- Suporte e fica só no Receptivo. Ana (AT2) continua no Suporte (pai).
with x as (insert into administracao.setores (empresa_id, nome, setor_pai_id)
           values (testes.idv('E1'), 'Receptivo', testes.idv('SUPORTE')) returning id)
  insert into testes.ids select 'REC', id from x;
with x as (insert into administracao.setores (empresa_id, nome, setor_pai_id)
           values (testes.idv('E1'), 'Implantação', testes.idv('SUPORTE')) returning id)
  insert into testes.ids select 'IMPL', id from x;
delete from administracao.usuario_setores where usuario_id = testes.idv('AT1');
insert into administracao.usuario_setores values (testes.idv('E1'), testes.idv('AT1'), testes.idv('REC'));

-- Dois níveis
select throws_ok(
  format('insert into administracao.setores (empresa_id, nome, setor_pai_id) values (%s, %L, %s)',
         testes.idv('E1'), 'Terceiro nível', testes.idv('REC')),
  'P0001', 'Escolha um setor principal como pai: subsetores não têm subsetores',
  'subsetor não tem subsetores'
);
select throws_ok(
  format('update administracao.setores set setor_pai_id = %s where id = %s', testes.idv('DEV'), testes.idv('SUPORTE')),
  'P0001', 'Este setor tem subsetores e não pode virar subsetor de outro',
  'setor com subsetores não vira subsetor'
);

set local role authenticated;
-- Categoria SIMPLES aponta para Suporte (pai): chamado no nível do pai
select testes.abrir('C1', 'SOL1');
select testes.como('AT1');
select ok(exists(select 1 from atendimento.chamados where id = testes.idv('C1')),
  'quem está só no subsetor vê os chamados do nível do pai');

-- Chamado no subsetor Implantação: Ana (pai) vê; Bruno (Receptivo, irmão) não
select testes.como('ADM');
select atendimento.transferir_setor(testes.idv('C1'), testes.idv('IMPL'), 'Implantação');
select is((select responsavel_id from atendimento.chamados where id = testes.idv('C1')), testes.idv('AT2'),
  'chamado no subsetor é distribuído para quem está no pai');
select testes.como('AT2');
select ok(exists(select 1 from atendimento.chamados where id = testes.idv('C1')),
  'quem está no pai vê os chamados dos subsetores');
select testes.como('AT1');
select ok(not exists(select 1 from atendimento.chamados where id = testes.idv('C1')),
  'quem está num subsetor não vê os chamados de um subsetor irmão');

-- Reatribuição segue a mesma regra
select testes.como('ADM');
select throws_ok(
  format('select atendimento.reatribuir_chamado(%s, %s)', testes.idv('C1'), testes.idv('AT1')),
  'P0001', 'Atendente não pertence ao setor do chamado',
  'não reatribui para quem está em subsetor irmão'
);
select atendimento.transferir_setor(testes.idv('C1'), testes.idv('REC'), 'Receptivo');
select atendimento.reatribuir_chamado(testes.idv('C1'), testes.idv('AT1'));
select is((select responsavel_id from atendimento.chamados where id = testes.idv('C1')), testes.idv('AT1'),
  'reatribui para quem está no subsetor do chamado');

-- Relatório pelo pai soma os subsetores
select is((select abertos from atendimento.relatorio_indicadores(now() - interval '1 day', now() + interval '1 day', testes.idv('SUPORTE'))),
  1::bigint, 'relatório filtrado pelo pai conta os chamados dos subsetores');

-- Exclusão: subsetores contam como vínculo
select throws_ok(
  format('delete from administracao.setores where id = %s', testes.idv('SUPORTE')),
  'P0001', null, 'setor com subsetores não é excluído'
);

select * from finish();
rollback;

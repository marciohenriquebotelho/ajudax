-- Exclusão de cadastros: só sem vínculos, com mensagem dizendo o que está ligado
begin;
\ir fixture.psql
select plan(9);

set local role authenticated;
select testes.abrir('C1', 'SOL1');
select testes.como('ADM');

-- Com vínculos: bloqueia e diz o quê
select throws_ok(
  format('delete from administracao.setores where id = %s', testes.idv('SUPORTE')),
  'P0001', 'Não é possível excluir: o setor está ligado a 1 chamado, 2 categorias e 2 usuários. Desative-o em vez de excluir.',
  'setor com chamado, categorias e usuários não é excluído'
);
select throws_ok(
  format('delete from administracao.produtos where id = %s', testes.idv('PROD')),
  'P0001', 'Não é possível excluir: o produto está ligado a 1 chamado e 2 clientes. Desative-o em vez de excluir.',
  'produto com chamado e clientes não é excluído'
);
select throws_ok(
  format('delete from atendimento.categorias where id = %s', testes.idv('SIMPLES')),
  'P0001', 'Não é possível excluir: a categoria está ligada a 1 chamado. Desative-a em vez de excluir.',
  'categoria com chamado não é excluída'
);
select throws_ok(
  format('delete from atendimento.prioridades where empresa_id = %s and padrao', testes.idv('E1')),
  'P0001', 'A prioridade padrão não pode ser excluída. Marque outra como padrão antes.',
  'prioridade padrão não é excluída'
);
select throws_ok(
  format('delete from atendimento.status where empresa_id = %s and comportamento = %L and padrao', testes.idv('E1'), 'novo'),
  'P0001', 'O status padrão do comportamento não pode ser excluído. Marque outro como padrão antes.',
  'status padrão não é excluído'
);

-- Status usado como padrão de setor
insert into atendimento.status (empresa_id, nome, comportamento) values (testes.idv('E1'), 'Em análise', 'em_andamento');
insert into atendimento.setor_status_padrao (empresa_id, setor_id, status_id)
  select testes.idv('E1'), testes.idv('DEV'), id from atendimento.status where empresa_id = testes.idv('E1') and nome = 'Em análise';
select throws_ok(
  format('delete from atendimento.status where empresa_id = %s and nome = %L', testes.idv('E1'), 'Em análise'),
  'P0001', 'Não é possível excluir: o status está ligado a 1 setor (como status padrão). Desative-o em vez de excluir.',
  'status usado como padrão de setor não é excluído'
);

-- Sem vínculos: exclui (prazos de SLA saem junto com a categoria)
insert into atendimento.categorias (empresa_id, nome, setor_id) values (testes.idv('E1'), 'Nova', testes.idv('DEV'));
insert into atendimento.prazos_sla (empresa_id, politica_id, categoria_id, primeira_resposta_min, resolucao_min)
  select testes.idv('E1'), p.id, c.id, 30, 300 from atendimento.politicas_sla p, atendimento.categorias c
  where p.empresa_id = testes.idv('E1') and p.padrao and c.empresa_id = testes.idv('E1') and c.nome = 'Nova';
delete from atendimento.categorias where empresa_id = testes.idv('E1') and nome = 'Nova';
select is((select count(*) from atendimento.categorias where empresa_id = testes.idv('E1') and nome = 'Nova')::int, 0,
  'categoria sem chamados é excluída, com os prazos de SLA');

insert into administracao.setores (empresa_id, nome) values (testes.idv('E1'), 'Temporário');
delete from administracao.setores where empresa_id = testes.idv('E1') and nome = 'Temporário';
select is((select count(*) from administracao.setores where empresa_id = testes.idv('E1') and nome = 'Temporário')::int, 0,
  'setor sem vínculos é excluído');

-- Atendente não exclui (RLS: nada é apagado)
select testes.como('AT1');
delete from atendimento.prioridades where empresa_id = testes.idv('E1') and not padrao;
select testes.como('ADM');
select is((select count(*) from atendimento.prioridades where empresa_id = testes.idv('E1'))::int, 4,
  'atendente não exclui cadastros');

select * from finish();
rollback;

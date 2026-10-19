-- Regras dos cadastros (etapa 3) e relatório por atendente (etapa 8)
begin;
\ir fixture.psql
select plan(11);

set local role authenticated;
-- Aberto antes de trocar a política padrão (a nova padrão não tem prazos)
select testes.abrir('C1', 'SOL1');
select testes.como('ADM');

select throws_ok(
  format('delete from atendimento.canais_origem where empresa_id = %s and portal', testes.idv('E1')),
  'P0001', 'O canal Portal é do sistema e não pode ser removido', 'canal Portal não pode ser removido'
);
select throws_ok(
  format('update atendimento.politicas_sla set padrao = false where empresa_id = %s and padrao', testes.idv('E1')),
  'P0001', null, 'a empresa não fica sem política padrão'
);
insert into atendimento.politicas_sla (empresa_id, nome, padrao) values (testes.idv('E1'), 'Contrato Ouro', true);
select is((select nome from atendimento.politicas_sla where empresa_id = testes.idv('E1') and padrao), 'Contrato Ouro',
  'marcar outra política como padrão troca a padrão');
-- Sem triagem: categoria e produto sem setor impedem a abertura
reset role;
with x as (insert into atendimento.categorias (empresa_id, nome) values (testes.idv('E1'), 'Sem setor') returning id)
  insert into testes.ids select 'SEM_SETOR', id from x;
set local role authenticated;
select testes.como('SOL1');
select throws_ok(
  format('select atendimento.abrir_chamado(%s, %s, %L, %L)', testes.idv('PROD'), testes.idv('SEM_SETOR'), 'Sem setor', 'Teste'),
  'P0001', 'Esta categoria e este produto não têm setor definido. O administrador precisa configurar o setor em um deles',
  'sem setor na categoria nem no produto, a abertura é recusada'
);
select testes.como('ADM');
select throws_ok(
  format('update administracao.usuarios_internos set perfil = %L where id = %s', 'atendente', testes.idv('ADM')),
  'P0001', 'A empresa precisa de ao menos um administrador ativo', 'a empresa não fica sem administrador'
);
select throws_ok(
  format('update atendimento.status set ativo = false where empresa_id = %s and comportamento = %L and padrao', testes.idv('E1'), 'novo'),
  'P0001', null, 'status padrão não pode ser desativado'
);

-- Atendente não altera cadastros
select testes.como('AT1');
update administracao.setores set nome = 'Hackeado' where id = testes.idv('SUPORTE');
select is((select nome from administracao.setores where id = testes.idv('SUPORTE')), 'Suporte',
  'atendente não altera cadastros (RLS)');

-- Relatório por atendente
select testes.como('AT2');
select atendimento.reclassificar_chamado(testes.idv('C1'), testes.idv('MELHORIA'), 'Escopo maior');
select atendimento.transferir_setor(testes.idv('C1'), testes.idv('DEV'), 'É bug');

select testes.como('ADM');
select is(
  (select row(atendidos, transferencias, reclassificacoes_prazo_maior)::text
     from atendimento.relatorio_por_atendente(now() - interval '1 day', now() + interval '1 day')
    where atendente = 'Ana'),
  row(0::bigint, 1::bigint, 1::bigint)::text,
  'Ana: transferiu 1 e reclassificou 1 com aumento de prazo (o chamado saiu dela)'
);
select is(
  (select atendidos from atendimento.relatorio_por_atendente(now() - interval '1 day', now() + interval '1 day')
    where atendente = 'Sara'),
  1::bigint,
  'Sara recebeu o chamado transferido'
);

select testes.como('AT1');
select throws_ok(
  'select * from atendimento.relatorio_por_atendente(now() - interval ''1 day'', now())',
  'P0001', 'Relatórios disponíveis para supervisor e administrador', 'atendente não acessa relatórios'
);

select testes.como('SUP');
select is(
  (select count(*) from atendimento.relatorio_por_atendente(now() - interval '1 day', now() + interval '1 day')
    where atendente in ('Ana', 'Bruno'))::int,
  1,
  'supervisora vê no relatório só quem teve atividade nos chamados do seu setor'
);

select * from finish();
rollback;

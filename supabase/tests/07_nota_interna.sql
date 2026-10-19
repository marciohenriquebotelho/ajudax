-- Converter mensagem pública da equipe em nota interna
begin;
\ir fixture.psql
select plan(7);

set local role authenticated;
select testes.abrir('C1', 'SOL1');   -- vai para Ana

select testes.como('AT2');
insert into testes.ids select 'MSG', atendimento.responder_chamado(testes.idv('C1'), 'Senha do servidor: 1234');

reset role;
select ok(exists(select 1 from atendimento.fila_emails where modelo = 'resposta_atendente' and (dados ->> 'mensagem_id')::bigint = testes.idv('MSG')),
  'resposta pública enfileirou e-mail');
set local role authenticated;

-- Bruno é do setor, mas não é autor nem responsável
select testes.como('AT1');
select throws_ok(format('select atendimento.converter_em_nota_interna(%s)', testes.idv('MSG')), 'P0001', null,
  'quem não é autor, responsável ou admin não converte');

select testes.como('AT2');
select lives_ok(format('select atendimento.converter_em_nota_interna(%s)', testes.idv('MSG')), 'autora converte a mensagem');
select throws_ok(format('select atendimento.converter_em_nota_interna(%s)', testes.idv('MSG')), 'P0001',
  'A mensagem já é uma nota interna', 'não converte duas vezes');
select ok(exists(select 1 from atendimento.chamado_eventos where chamado_id = testes.idv('C1') and tipo = 'mensagem_ocultada'),
  'conversão fica registrada no histórico');

select testes.como('SOL1');
select is((select count(*) from atendimento.mensagens where id = testes.idv('MSG'))::int, 0, 'solicitante deixa de ver a mensagem');

reset role;
select ok(not exists(select 1 from atendimento.fila_emails where modelo = 'resposta_atendente' and status = 'pendente'
                       and (dados ->> 'mensagem_id')::bigint = testes.idv('MSG')),
  'e-mail pendente da mensagem foi cancelado');

select * from finish();
rollback;

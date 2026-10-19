-- Isolamento (RLS): empresas, clientes, setores, notas internas e fila de e-mails
begin;
\ir fixture.psql
select plan(18);

set local role authenticated;
select testes.abrir('C1', 'SOL1');
select testes.abrir('C2', 'SOL2');
select testes.abrir('C3', 'SOL3');

-- Nota interna e resposta pública da equipe
select testes.como('AT2');
select atendimento.responder_chamado(testes.idv('C1'), 'Estou verificando.');
select atendimento.responder_chamado(testes.idv('C1'), 'Log do servidor indica falha no certificado', true);

-- Solicitante: só os próprios chamados
select testes.como('SOL1');
select is((select count(*) from atendimento.chamados)::int, 1, 'solicitante vê só o chamado que abriu');
select is((select count(*) from atendimento.mensagens where chamado_id = testes.idv('C1'))::int, 1,
  'solicitante não vê a nota interna');
select is((select count(*) from atendimento.mensagens where interna)::int, 0, 'nenhuma nota interna chega ao solicitante');
select is((select count(*) from atendimento.chamado_eventos)::int, 0, 'solicitante não lê o histórico interno');

-- Gerente do cliente: todos os chamados do cliente, nada de outro cliente
select testes.como('GER');
select is((select count(*) from atendimento.chamados)::int, 2, 'gerente vê todos os chamados do seu cliente');
select is((select count(*) from atendimento.mensagens where interna)::int, 0, 'gerente também não vê notas internas');

-- Outro cliente da mesma empresa
select testes.como('SOL3');
select is((select count(*) from atendimento.chamados)::int, 1, 'cliente B vê só o próprio chamado');
select is((select count(*) from administracao.clientes)::int, 1, 'solicitante vê só o próprio cliente');

-- Setores: supervisora do Desenvolvimento não vê o Suporte
select testes.como('SUP');
select is((select count(*) from atendimento.chamados)::int, 0, 'interno só vê chamados dos seus setores');
select throws_ok(
  format('select atendimento.responder_chamado(%s, %L)', testes.idv('C1'), 'oi'),
  'P0001', 'Chamado não encontrado',
  'interno não age em chamado de outro setor'
);

-- Atendente do setor vê as notas internas
select testes.como('AT1');
select is((select count(*) from atendimento.mensagens where interna)::int, 1, 'equipe do setor vê a nota interna');

-- Administrador vê toda a empresa
select testes.como('ADM');
select is((select count(*) from atendimento.chamados)::int, 3, 'administrador vê todos os chamados da empresa');

-- Outra empresa não vê nada da E1
select testes.como('OUT');
select is((select count(*) from atendimento.chamados)::int, 0, 'outra empresa não vê chamados');
select is((select count(*) from administracao.clientes)::int, 0, 'outra empresa não vê clientes');
select is((select count(*) from administracao.usuarios_internos)::int, 1, 'outra empresa só vê a própria equipe');

-- Escrita direta bloqueada e fila de e-mails fechada
select testes.como('SOL1');
select throws_ok(
  format('insert into atendimento.chamados (empresa_id) values (%s)', testes.idv('E1')),
  '42501', null, 'insert direto em chamados é bloqueado'
);
select throws_ok('select * from atendimento.fila_emails', '42501', null, 'usuário não lê a fila de e-mails');
select throws_ok('select * from atendimento.servico_reservar_emails(5)', '42501', null,
  'usuário não executa as funções de serviço da fila');

select * from finish();
rollback;

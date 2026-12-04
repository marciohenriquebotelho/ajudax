-- Plataforma: super admin lista e edita a equipe interna de qualquer empresa
begin;
\ir fixture.psql
select plan(8);

set local role authenticated;
select testes.como('SA');

select is((select count(*) from administracao.usuarios_empresa_plataforma(testes.idv('E1')))::int, 4,
  'super admin lista a equipe da empresa');
select is((select setores from administracao.usuarios_empresa_plataforma(testes.idv('E1')) where id = testes.idv('AT1')),
  array[testes.idv('SUPORTE')], 'lista traz os setores do usuário');
select is((select count(*) from administracao.setores_empresa_plataforma(testes.idv('E1')))::int, 2,
  'super admin lista os setores da empresa');

select administracao.atualizar_usuario_plataforma(testes.idv('AT1'), ' Bruno Lima ', 'supervisor', true,
  array[testes.idv('DEV')]);
select is((select nome || '/' || perfil from administracao.usuarios_empresa_plataforma(testes.idv('E1')) where id = testes.idv('AT1')),
  'Bruno Lima/supervisor', 'super admin edita nome e perfil');
select is((select setores from administracao.usuarios_empresa_plataforma(testes.idv('E1')) where id = testes.idv('AT1')),
  array[testes.idv('DEV')], 'setores são substituídos');

select throws_ok(
  format('select administracao.atualizar_usuario_plataforma(%s, %L, %L, true, array[%s]::bigint[])',
    testes.idv('OUT'), 'Outro', 'administrador', testes.idv('SUPORTE')),
  'P0001', 'Setor não pertence à empresa do usuário', 'setor de outra empresa é recusado');
select throws_ok(
  format('select administracao.atualizar_usuario_plataforma(%s, %L, %L, false, %L::bigint[])',
    testes.idv('OUT'), 'Outro', 'administrador', '{}'),
  'P0001', 'A empresa precisa de ao menos um administrador ativo', 'não desativa o último administrador');

select testes.como('ADM');
select throws_ok(
  format('select * from administracao.usuarios_empresa_plataforma(%s)', testes.idv('E2')),
  'P0001', 'Acesso restrito ao administrador da plataforma', 'administrador da empresa não usa a função da plataforma');

select * from finish();
rollback;

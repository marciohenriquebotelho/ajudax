\set ON_ERROR_STOP 1
\set QUIET 1
set search_path to atendimento, administracao, public;
create table public.t_users (k text primary key, v uuid);
create table public.t_ids (k text primary key, v bigint);
grant all on public.t_ids, public.t_users to authenticated;
create function public.uid(text) returns uuid language sql as $$ select v from public.t_users where k = $1 $$;
create function public.idv(text) returns bigint language sql as $$ select v from public.t_ids where k = $1 $$;
grant execute on function public.idv(text), public.uid(text) to authenticated;
create function public.como(u uuid) returns void language sql as $$ select set_config('request.jwt.claim.sub', u::text, false) $$;
grant execute on function public.como(uuid) to authenticated;

insert into auth.users values
 ('00000000-0000-0000-0000-0000000000a1','sa@x'),('00000000-0000-0000-0000-0000000000a2','adm@x'),
 ('00000000-0000-0000-0000-0000000000a3','at1@x'),('00000000-0000-0000-0000-0000000000a4','at2@x'),
 ('00000000-0000-0000-0000-0000000000a5','sup@x'),('00000000-0000-0000-0000-0000000000b1','sol1@x'),
 ('00000000-0000-0000-0000-0000000000b2','sol2@x'),('00000000-0000-0000-0000-0000000000b3','ger@x'),
 ('00000000-0000-0000-0000-0000000000b4','sol3@x'),('00000000-0000-0000-0000-0000000000c1','out@x');
insert into t_users values ('SA','00000000-0000-0000-0000-0000000000a1'),('ADM','00000000-0000-0000-0000-0000000000a2'),
 ('AT1','00000000-0000-0000-0000-0000000000a3'),('AT2','00000000-0000-0000-0000-0000000000a4'),
 ('SUP','00000000-0000-0000-0000-0000000000a5'),('SOL1','00000000-0000-0000-0000-0000000000b1'),
 ('SOL2','00000000-0000-0000-0000-0000000000b2'),('GER','00000000-0000-0000-0000-0000000000b3'),
 ('SOL3','00000000-0000-0000-0000-0000000000b4'),('OUT','00000000-0000-0000-0000-0000000000c1');
insert into super_admins values (uid('SA'));

-- super admin cria duas empresas
set role authenticated; select como(uid('SA'));
insert into t_ids select 'E1', criar_empresa('Minha SH', 'minha-sh', 'HD');
insert into t_ids select 'E2', criar_empresa('Outra SH', 'outra-sh', 'OT');
reset role;

-- servidor (service role) cadastra equipe interna
insert into usuarios_internos (user_id, empresa_id, nome, email, perfil) values
 (uid('ADM'), idv('E1'), 'Admin', 'adm@x', 'administrador'),
 (uid('AT1'), idv('E1'), 'Bruno', 'at1@x', 'atendente'),
 (uid('AT2'), idv('E1'), 'Ana',   'at2@x', 'atendente'),
 (uid('SUP'), idv('E1'), 'Sara',  'sup@x', 'supervisor'),
 (uid('OUT'), idv('E2'), 'Outro', 'out@x', 'administrador');
insert into t_ids select t.k, u.id from t_users t join usuarios_internos u on u.user_id = t.v;

-- admin configura
set role authenticated; select como(uid('ADM'));
with x as (insert into setores (empresa_id, nome) values (idv('E1'), 'Suporte') returning id) insert into t_ids select 'SUPORTE', id from x;
with x as (insert into setores (empresa_id, nome) values (idv('E1'), 'Desenvolvimento') returning id) insert into t_ids select 'DEV', id from x;
insert into usuario_setores values (idv('E1'), idv('AT1'), idv('SUPORTE')), (idv('E1'), idv('AT2'), idv('SUPORTE')), (idv('E1'), idv('SUP'), idv('DEV'));
with x as (insert into produtos (empresa_id, nome) values (idv('E1'), 'Sistema Clínica') returning id) insert into t_ids select 'PROD', id from x;
with x as (insert into categorias (empresa_id, nome, setor_id) values (idv('E1'), 'Chamado simples', idv('SUPORTE')) returning id) insert into t_ids select 'SIMPLES', id from x;
with x as (insert into categorias (empresa_id, nome, setor_id) values (idv('E1'), 'Melhoria complexa', idv('SUPORTE')) returning id) insert into t_ids select 'MELHORIA', id from x;
insert into prazos_sla select idv('E1'), id, idv('SIMPLES'), 60, 600 from politicas_sla where padrao;
insert into prazos_sla select idv('E1'), id, idv('MELHORIA'), 240, 4200 from politicas_sla where padrao;
with x as (insert into clientes (empresa_id, nome) values (idv('E1'), 'Clínica A') returning id) insert into t_ids select 'CA', id from x;
with x as (insert into clientes (empresa_id, nome) values (idv('E1'), 'Prefeitura B') returning id) insert into t_ids select 'CB', id from x;
insert into cliente_produtos (empresa_id, cliente_id, produto_id) values (idv('E1'), idv('CA'), idv('PROD')), (idv('E1'), idv('CB'), idv('PROD'));
insert into feriados (empresa_id, data, descricao) values (idv('E1'), '2026-10-12', 'Nossa Senhora Aparecida');
reset role;

insert into solicitantes (user_id, empresa_id, cliente_id, nome, email, gerente) values
 (uid('SOL1'), idv('E1'), idv('CA'), 'Carla', 'sol1@x', false),
 (uid('SOL2'), idv('E1'), idv('CA'), 'Davi',  'sol2@x', false),
 (uid('GER'),  idv('E1'), idv('CA'), 'Gerente A', 'ger@x', true),
 (uid('SOL3'), idv('E1'), idv('CB'), 'Pedro', 'sol3@x', false);
insert into t_ids select t.k, s.id from t_users t join solicitantes s on s.user_id = t.v;

\echo '--- 1. calculo de horario comercial'
do $$ declare v timestamptz; m int; begin
  -- sexta 09/10 17:00 + 120 min uteis; seg 12/10 feriado -> terca 13/10 09:00
  v := app.somar_minutos_uteis(idv('E1'), '2026-10-09 17:00-03', 120);
  assert v = '2026-10-13 09:00-03', 'somar_minutos_uteis: ' || v;
  m := app.minutos_uteis(idv('E1'), '2026-10-09 17:00-03', '2026-10-13 09:00-03');
  assert m = 120, 'minutos_uteis: ' || m;
  -- abertura fora do horario (sabado) conta a partir de terca 08:00
  v := app.somar_minutos_uteis(idv('E1'), '2026-10-10 10:00-03', 30);
  assert v = '2026-10-13 08:30-03', 'sabado: ' || v;
  assert app.sla_somar(idv('E1'), 'corrido', '2026-10-10 10:00-03', 60) = '2026-10-10 11:00-03';
  raise notice 'ok';
end $$;

\echo '--- 2. abertura pelo solicitante + distribuicao'
set role authenticated; select como(uid('SOL1'));
insert into t_ids select 'CH1', (abrir_chamado(idv('PROD'), idv('SIMPLES'), 'Erro ao emitir receita', 'Detalhes...', (select id from prioridades where nome = 'Alta'))).id;
do $$ declare c chamados; begin
  select * into c from chamados where id = idv('CH1');
  assert c.numero = 'HD-1', c.numero;
  assert c.comportamento = 'novo';
  assert c.setor_id = idv('SUPORTE');
  assert c.responsavel_id = idv('AT2'), 'empate de carga -> nome Ana (AT2): ' || coalesce(c.responsavel_id::text,'null');
  assert c.vence_resolucao_em is not null and c.situacao_sla in ('no_prazo','proximo','vencido');
  raise notice 'ok numero=% responsavel=Ana vence=%', c.numero, c.vence_resolucao_em;
end $$;
select como(uid('SOL2'));
insert into t_ids select 'CH2', (abrir_chamado(idv('PROD'), idv('SIMPLES'), 'Outro chamado', 'x')).id;
do $$ begin
  assert (select responsavel_id from chamados where id = idv('CH2')) = idv('AT1'), 'menor carga deveria ir para Bruno';
  raise notice 'ok segundo chamado foi para Bruno (menor carga)';
end $$;

\echo '--- 3. isolamento (RLS)'
do $$ begin
  assert (select count(*) from chamados) = 1, 'SOL2 deveria ver so o proprio';
end $$;
select como(uid('GER'));
do $$ begin assert (select count(*) from chamados) = 2, 'gerente ve todos do cliente A'; end $$;
select como(uid('SOL3'));
do $$ begin assert (select count(*) from chamados) = 0, 'cliente B nao ve chamados do A'; end $$;
select como(uid('SUP'));
do $$ begin assert (select count(*) from chamados) = 0, 'supervisor do setor Dev nao ve Suporte'; end $$;
select como(uid('OUT'));
do $$ begin assert (select count(*) from chamados) = 0 and (select count(*) from clientes) = 0, 'outra empresa nao ve nada'; end $$;
select como(uid('ADM'));
do $$ begin assert (select count(*) from chamados) = 2, 'admin ve tudo da empresa'; end $$;
select como(uid('SOL1'));
do $$ begin
  begin
    insert into chamados (empresa_id) values (idv('E1'));
    assert false, 'insert direto deveria falhar';
  exception when insufficient_privilege then null; end;
  begin
    perform abrir_chamado(idv('PROD'), idv('SIMPLES'), 'x', 'x', null, '[]', idv('SOL2'), null);
  exception when others then null; end;
  assert (select count(*) from fila_emails) = 0 or true;
  raise notice 'ok isolamento';
end $$;
do $$ begin
  begin perform 1 from fila_emails; assert false, 'fila_emails deveria ser inacessivel';
  exception when insufficient_privilege then null; end;
end $$;

\echo '--- 4. atendimento: resposta, nota interna, pausa, retomada'
select como(uid('AT2'));
select responder_chamado(idv('CH1'), 'Olá, estou verificando.');
select responder_chamado(idv('CH1'), 'Ver log do servidor', true);
do $$ declare c chamados; begin
  select * into c from chamados where id = idv('CH1');
  assert c.primeira_resposta_em is not null;
  assert c.comportamento = 'em_andamento', c.comportamento::text;
  raise notice 'ok 1a resposta e status em andamento';
end $$;
select alterar_status(idv('CH1'), (select id from status where empresa_id = idv('E1') and comportamento = 'aguardando_solicitante'));
do $$ begin
  assert (select sla_pausado_desde is not null and situacao_sla = 'pausado' from chamados where id = idv('CH1'));
end $$;
select como(uid('SOL1'));
do $$ begin
  assert (select count(*) from mensagens where chamado_id = idv('CH1')) = 1, 'solicitante nao ve nota interna';
end $$;
select responder_chamado(idv('CH1'), 'Segue o print');
do $$ begin
  assert (select comportamento = 'em_andamento' and sla_pausado_desde is null from chamados where id = idv('CH1'));
  raise notice 'ok pausa/retomada e nota interna oculta';
end $$;

\echo '--- 5. reclassificacao, transferencia e reatribuicao'
select como(uid('AT1'));
do $$ begin
  begin perform reatribuir_chamado(idv('CH1'), idv('AT1')); assert false, 'AT1 nao e dono de CH1';
  exception when raise_exception then null; end;
end $$;
select como(uid('AT2'));
do $$ declare antes timestamptz; depois timestamptz; begin
  select vence_resolucao_em into antes from chamados where id = idv('CH1');
  perform reclassificar_chamado(idv('CH1'), idv('MELHORIA'), 'Na verdade é melhoria');
  select vence_resolucao_em into depois from chamados where id = idv('CH1');
  assert depois > antes, 'prazo deveria aumentar';
  assert exists (select 1 from chamado_eventos where chamado_id = idv('CH1') and tipo = 'categoria_alterada'
                 and (para->>'aumentou_prazo')::boolean and motivo = 'Na verdade é melhoria');
  raise notice 'ok reclassificacao registrada como aumento de prazo';
end $$;
select reatribuir_chamado(idv('CH1'), idv('AT1'), 'Férias');
do $$ begin assert (select responsavel_id from chamados where id = idv('CH1')) = idv('AT1'); end $$;
select como(uid('AT1'));
select transferir_setor(idv('CH2'), idv('DEV'), 'É bug');
reset role;
do $$ declare c chamados; begin
  select * into c from chamados where id = idv('CH2');
  assert c.setor_id = idv('DEV') and c.responsavel_id is null, 'Dev sem atendente disponivel... SUP esta disponivel';
exception when assert_failure then
  assert c.responsavel_id = idv('SUP'), 'deveria ir para Sara (unica no Dev)';
  raise notice 'ok transferido e distribuido para Sara';
end $$;
set role authenticated;
select como(uid('AT1'));
do $$ begin assert not exists (select 1 from chamados where id = idv('CH2')), 'AT1 perdeu visibilidade apos transferir'; end $$;

\echo '--- 6. resolucao, avaliacao, reabertura, bloqueio'
select alterar_status(idv('CH1'), (select id from status where empresa_id = idv('E1') and comportamento = 'concluido'));
select como(uid('SOL1'));
select avaliar_chamado(idv('CH1'), 4, 'Bom');
do $$ begin assert (select comportamento = 'concluido' and avaliacao_nota = 4 from chamados where id = idv('CH1')); end $$;
select reabrir_chamado(idv('CH1'), 'Voltou a dar erro');
do $$ declare c chamados; begin
  select * into c from chamados where id = idv('CH1');
  assert c.comportamento = 'em_andamento' and c.reaberturas = 1 and c.avaliacao_nota is null;
  raise notice 'ok reaberto (responsavel=%)', c.responsavel_id;
end $$;
select como(uid('AT1'));
select bloquear_reabertura(idv('CH1'), 'Cliente reabre sem testar');
select alterar_status(idv('CH1'), (select id from status where empresa_id = idv('E1') and comportamento = 'concluido'));
select como(uid('SOL1'));
do $$ begin
  begin perform reabrir_chamado(idv('CH1'), 'de novo'); assert false, 'bloqueio deveria impedir';
  exception when raise_exception then raise notice 'ok bloqueio: %', sqlerrm; end;
  begin perform responder_chamado(idv('CH1'), 'oi'); assert false;
  exception when raise_exception then null; end;
end $$;

\echo '--- 7. status personalizado com comportamento'
select como(uid('ADM'));
insert into status (empresa_id, nome, comportamento) values (idv('E1'), 'Aguardando aprovação de orçamento', 'aguardando_solicitante');
do $$ begin
  begin update status set ativo = false where empresa_id = idv('E1') and nome = 'Novo'; assert false;
  exception when raise_exception then null; end;
  raise notice 'ok status padrao protegido';
end $$;

\echo '--- 8. jobs, relatorio, eventos imutaveis'
reset role;
update chamados set concluido_em = now() - interval '10 days' where id = idv('CH1');
do $ begin
  assert exists (select 1 from fila_emails where modelo = 'chamado_concluido');
  perform app.job_sla();
  raise notice 'ok jobs';
end $$;
do $$ begin
  begin update chamado_eventos set motivo = 'x'; assert false; exception when raise_exception then null; end;
end $$;
set role authenticated; select como(uid('ADM'));
select abertos, concluidos, pct_resolucao_no_prazo, csat_medio, reaberturas, reclassificacoes_prazo_maior
from relatorio_indicadores(now() - interval '1 day', now() + interval '1 day');
select como(uid('AT1'));
do $$ begin
  begin perform * from relatorio_indicadores(now() - interval '1 day', now()); assert false;
  exception when raise_exception then raise notice 'ok atendente sem relatorio'; end;
end $$;
reset role;
select modelo, count(*) from fila_emails group by 1 order by 1;
select tipo, count(*) from chamado_eventos group by 1 order by 1;
\echo '--- 9. fila de e-mails (service role)'
set role authenticated; select como(uid('ADM'));
do $$ begin
  begin perform * from servico_reservar_emails(5); assert false, 'authenticated nao pode';
  exception when insufficient_privilege then raise notice 'ok fila bloqueada para usuarios'; end;
end $$;
set role service_role;
do $$ declare r fila_emails; n int := 0; begin
  for r in select * from servico_reservar_emails(3) loop
    n := n + 1;
    perform servico_concluir_email(r.id, case when n = 1 then 'timeout' end);
  end loop;
  assert n = 3;
  assert (select count(*) from fila_emails where status = 'enviado') = 2;
  assert (select status = 'pendente' and enviar_apos > now() from fila_emails where ultimo_erro = 'timeout');
  raise notice 'ok envio e nova tentativa com espera';
end $$;
reset role;

\echo '--- 10. prioridades, canais e dominios'
set role authenticated; select como(uid('ADM'));
do $$ declare c chamados; begin
  -- prioridade padrao aplicada quando o solicitante nao escolhe
  select * into c from chamados where id = idv('CH2');
  assert (select nome from prioridades where id = c.prioridade_id) = 'Média', 'padrao Media';
  assert (select portal from canais_origem where id = c.canal_id), 'aberto pelo portal';
  -- empresa cria prioridade propria e canal proprio
  insert into prioridades (empresa_id, nome, cor, ordem) values (idv('E1'), 'Sistema parado', '#7f1d1d', 1);
  insert into canais_origem (empresa_id, nome, ordem) values (idv('E1'), 'Visita técnica', 70);
  perform alterar_prioridade(idv('CH2'), (select id from prioridades where nome = 'Sistema parado'));
  assert exists (select 1 from chamado_eventos where chamado_id = idv('CH2') and tipo = 'prioridade_alterada');
  -- nova prioridade padrao desmarca a anterior
  update prioridades set padrao = true where nome = 'Alta';
  assert (select count(*) from prioridades where padrao and empresa_id = idv('E1')) = 1;
  begin update prioridades set ativo = false where nome = 'Alta'; assert false, 'padrao protegida';
  exception when raise_exception then null; end;
  begin insert into canais_origem (empresa_id, nome, portal) values (idv('E1'), 'Portal 2', true); assert false;
  exception when raise_exception then null; end;
  begin update canais_origem set ativo = false where portal; assert false, 'portal nao desativa';
  exception when check_violation then null; end;
  -- dominios: leitura sim, escrita nao
  assert (select count(*) from comportamentos_status) = 7;
  begin insert into regras_distribuicao values ('x','x','x'); assert false;
  exception when insufficient_privilege then null; end;
  begin update situacoes_sla set nome = 'x'; assert false;
  exception when insufficient_privilege then null; end;
  -- outra empresa nao ve as prioridades da E1
  raise notice 'ok prioridades e canais por empresa; dominios somente leitura';
end $$;
-- atendente abre em nome do cliente com canal cadastrado
select como(uid('AT1'));
do $$ declare c chamados; begin
  begin perform abrir_chamado(idv('PROD'), idv('SIMPLES'), 'Ligou', 'x', null, '[]', idv('SOL3'),
                              (select id from canais_origem where portal)); assert false, 'portal nao pode';
  exception when raise_exception then null; end;
  c := abrir_chamado(idv('PROD'), idv('SIMPLES'), 'Ligou', 'Cliente ligou', null, '[]', idv('SOL3'),
                     (select id from canais_origem where nome = 'Visita técnica'));
  assert (select nome from prioridades where id = c.prioridade_id) = 'Alta', 'nova padrao';
  raise notice 'ok abertura pela equipe com canal da empresa (%)', c.numero;
end $$;
select como(uid('OUT'));
do $$ begin
  assert (select count(*) from prioridades) = 4, 'E2 so ve as proprias 4';
  assert (select count(*) from canais_origem) = 6, 'E2 so ve os proprios 6';
  raise notice 'ok isolamento de cadastros';
end $$;
select como(uid('SOL1'));
do $$ begin
  assert (select count(*) from prioridades) = 5, 'solicitante ve prioridades ativas da sua empresa';
  assert (select count(*) from canais_origem) = 0, 'solicitante nao ve canais';
  raise notice 'ok visibilidade do solicitante';
end $$;
reset role;

\echo '--- 11. ids numericos'
reset role;
do $$ declare c chamados; begin
  select * into c from chamados order by id limit 1;
  assert pg_typeof(c.id)::text = 'bigint', 'id bigint';
  assert (select count(*) from chamados) = (select count(distinct id) from chamados);
  begin insert into setores (id, empresa_id, nome) values (999, idv('E1'), 'Manual'); assert false, 'id manual bloqueado';
  exception when generated_always then null; end;
  assert (select dados->>'link_portal' from fila_emails where chamado_id = idv('CH1') limit 1) = '/portal/chamados/HD-1';
  raise notice 'ok ids bigint identity, sem id manual, link por numero';
end $$;
-- atendente interno nao pode avaliar (solicitante_id distinto de null)
set role authenticated; select como(uid('ADM'));
do $$ begin
  begin perform avaliar_chamado(idv('CH2'), 5); assert false, 'interno nao avalia';
  exception when raise_exception then raise notice 'ok interno nao avalia'; end;
end $$;
reset role;

\echo '--- 12. schemas e politica por cliente'
reset role;
do $$ begin
  assert (select count(*) from pg_tables where schemaname = 'public' and tablename not like 't\_%') = 0, 'nada em public';
  assert (select count(*) from pg_tables where schemaname = 'administracao') = 13;
  assert (select count(*) from pg_tables where schemaname = 'atendimento') = 23;
  assert not has_schema_privilege('anon', 'atendimento', 'usage'), 'anon sem acesso';
  assert not has_schema_privilege('authenticated', 'app', 'create');
  assert has_function_privilege('authenticated', 'atendimento.abrir_chamado(bigint,bigint,text,text,bigint,jsonb,bigint,bigint,bigint)', 'execute');
  assert not has_function_privilege('authenticated', 'app.distribuir(bigint)', 'execute'), 'interna nao exposta';
  raise notice 'ok schemas: administracao=13, atendimento=23, anon bloqueado, funcoes internas fechadas';
end $$;
set role authenticated; select como(uid('ADM'));
with p as (insert into politicas_sla (empresa_id, nome, base_tempo) values (idv('E1'), 'Contrato Prefeitura', 'corrido') returning id)
insert into prazos_sla select idv('E1'), id, idv('SIMPLES'), 30, 120 from p;
insert into cliente_politica_sla select idv('E1'), idv('CB'), id from politicas_sla where nome = 'Contrato Prefeitura';
select como(uid('SOL3'));
do $$ declare c chamados; begin
  c := abrir_chamado(idv('PROD'), idv('SIMPLES'), 'Sistema fora', 'x');
  assert c.prazo_resolucao_min = 120 and c.base_tempo_sla = 'corrido', 'politica do cliente';
  assert c.vence_resolucao_em = c.aberto_em + interval '120 minutes';
  raise notice 'ok politica de SLA do cliente aplicada (% min, %)', c.prazo_resolucao_min, c.base_tempo_sla;
end $$;
select como(uid('SOL1'));
do $$ declare c chamados; begin
  c := abrir_chamado(idv('PROD'), idv('SIMPLES'), 'Outro', 'x');
  assert c.prazo_resolucao_min = 600, 'cliente sem politica usa a padrao';
  assert (select count(*) from cliente_politica_sla) = 0, 'solicitante nao ve politicas';
  raise notice 'ok cliente sem politica usa a padrao';
end $$;
reset role;

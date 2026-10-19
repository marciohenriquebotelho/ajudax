-- SLA: soma de minutos úteis (horário comercial + feriado) e tempo corrido
begin;
\ir fixture.psql
select plan(7);

-- Expediente padrão: seg–sex 08:00–18:00. Segunda 12/10/2026 é feriado.
select is(
  app.somar_minutos_uteis(testes.idv('E1'), '2026-10-09 17:00-03', 120),
  '2026-10-13 09:00-03'::timestamptz,
  'sexta 17h + 120 min úteis pula fim de semana e feriado: terça 09h'
);
select is(
  app.minutos_uteis(testes.idv('E1'), '2026-10-09 17:00-03', '2026-10-13 09:00-03'),
  120,
  'minutos úteis entre sexta 17h e terça 09h = 120 (sem sábado, domingo e feriado)'
);
select is(
  app.somar_minutos_uteis(testes.idv('E1'), '2026-10-10 10:00-03', 30),
  '2026-10-13 08:30-03'::timestamptz,
  'abertura no sábado começa a contar no próximo dia útil (terça, por causa do feriado)'
);
select is(
  app.somar_minutos_uteis(testes.idv('E1'), '2026-10-14 10:00-03', 600),
  '2026-10-15 10:00-03'::timestamptz,
  '600 min úteis = um expediente inteiro de 10 h'
);
select is(
  app.sla_somar(testes.idv('E1'), 'corrido', '2026-10-10 10:00-03', 60),
  '2026-10-10 11:00-03'::timestamptz,
  'tempo corrido ignora expediente e fim de semana'
);
select is(
  app.sla_minutos(testes.idv('E1'), 'horario_comercial', '2026-10-12 08:00-03', '2026-10-12 18:00-03'),
  0,
  'dia de feriado não conta minutos úteis'
);

-- Expediente com pausa para almoço (dois intervalos no mesmo dia)
delete from administracao.horarios_atendimento where empresa_id = testes.idv('E1') and dia_semana = 3;
insert into administracao.horarios_atendimento (empresa_id, dia_semana, inicio, fim) values
  (testes.idv('E1'), 3, '08:00', '12:00'), (testes.idv('E1'), 3, '13:00', '18:00');
select is(
  app.somar_minutos_uteis(testes.idv('E1'), '2026-10-14 11:30-03', 60),
  '2026-10-14 13:30-03'::timestamptz,
  'quarta 11h30 + 60 min úteis atravessa o almoço: 13h30'
);

select * from finish();
rollback;

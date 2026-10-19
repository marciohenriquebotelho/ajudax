-- =====================================================================
-- AJUDAX — Converter mensagem pública da equipe em nota interna
-- =====================================================================
-- Para quando a equipe responde publicamente algo que era só para a equipe.
-- A mensagem (e os anexos dela) passam a ser internos: o RLS esconde do
-- solicitante. Se o e-mail da resposta ainda está na fila, ele é cancelado.
-- Limitação: e-mail já enviado não volta.

insert into atendimento.tipos_evento values
  ('mensagem_ocultada', 'Mensagem convertida em nota interna');

create or replace function atendimento.converter_em_nota_interna(p_mensagem bigint)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_u administracao.usuarios_internos := app.exigir_interno();
  v_m atendimento.mensagens;
  v_c atendimento.chamados;
begin
  select * into v_m from atendimento.mensagens where id = p_mensagem for update;
  if not found then
    raise exception 'Mensagem não encontrada';
  end if;
  v_c := app.exigir_chamado(v_m.chamado_id);

  if v_m.interna then
    raise exception 'A mensagem já é uma nota interna';
  end if;
  if not v_m.autor_interno then
    raise exception 'Mensagens do solicitante não podem virar nota interna';
  end if;
  -- Autor da mensagem, responsáveis pelo chamado ou administrador
  if not (app.e_admin()
          or v_m.autor_id = auth.uid()
          or v_c.responsavel_id = v_u.id
          or exists (select 1 from atendimento.chamado_responsaveis r
                     where r.chamado_id = v_c.id and r.usuario_id = v_u.id)) then
    raise exception 'Somente o autor, os responsáveis pelo chamado ou um administrador podem fazer isso';
  end if;

  update atendimento.mensagens set interna = true where id = v_m.id;
  update atendimento.anexos set interno = true where mensagem_id = v_m.id;

  -- E-mail da resposta que ainda não saiu: não envia mais
  delete from atendimento.fila_emails
  where chamado_id = v_c.id and modelo = 'resposta_atendente' and status = 'pendente'
    and (dados ->> 'mensagem_id')::bigint = v_m.id;

  perform app.registrar_evento(v_c.empresa_id, v_c.id, 'mensagem_ocultada', null,
    jsonb_build_object('mensagem_id', v_m.id));
end $$;

revoke all on function atendimento.converter_em_nota_interna(bigint) from public, anon;
grant execute on function atendimento.converter_em_nota_interna(bigint) to authenticated;

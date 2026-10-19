import "server-only"

import { cache } from "react"

import { exigirPerfil, exigirSessao } from "@/lib/sessao"
import { FUSO_PADRAO } from "@/lib/sla"
import { schemas } from "@/lib/supabase/schemas"
import { criarClienteServidor } from "@/lib/supabase/server"

/**
 * Sessão de administrador + clientes por schema, para Server Actions e
 * páginas da administração. O RLS continua sendo quem garante o acesso.
 */
export async function contextoAdmin() {
  const sessao = await exigirPerfil("administrador")
  const supabase = await criarClienteServidor()
  return { sessao, supabase, ...schemas(supabase) }
}

/** Qualquer usuário interno (atendente, supervisor, administrador). */
export async function contextoInterno() {
  const sessao = await exigirSessao("interno")
  const supabase = await criarClienteServidor()
  return { sessao, supabase, ...schemas(supabase) }
}

/** Solicitante ou gerente do cliente (portal). */
export async function contextoPortal() {
  const sessao = await exigirSessao("solicitante")
  const supabase = await criarClienteServidor()
  return { sessao, supabase, ...schemas(supabase) }
}

/** Fuso da empresa do usuário logado (datas exibidas sempre nele). */
export const obterFuso = cache(async () => {
  const supabase = await criarClienteServidor()
  const { data } = await supabase.schema("administracao").from("empresas").select("fuso_horario").maybeSingle()
  return data?.fuso_horario ?? FUSO_PADRAO
})

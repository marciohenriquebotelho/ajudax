import type { SupabaseClient } from "@supabase/supabase-js"

import type { Database } from "@/types/database"

type Cliente = SupabaseClient<Database, "atendimento">

/**
 * Acesso por schema. O cliente padrão já aponta para `atendimento`;
 * use estes atalhos para deixar explícito qual schema cada consulta usa.
 *
 *   const { atd, adm } = schemas(supabase)
 *   await atd.from("chamados").select("...")
 *   await adm.from("clientes").select("...")
 */
export function schemas(supabase: Cliente) {
  return {
    adm: supabase.schema("administracao"),
    atd: supabase.schema("atendimento"),
    frt: supabase.schema("frotas"),
  }
}

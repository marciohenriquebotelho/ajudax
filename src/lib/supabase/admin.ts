import "server-only"

import { createClient } from "@supabase/supabase-js"

import type { Database } from "@/types/database"
import { supabaseEnv } from "./env"

/**
 * Cliente com a service role: ignora o RLS. Só para operações que o usuário
 * não pode fazer sozinho (convidar usuários no Auth). Nunca importe em código
 * que vá para o navegador — o `server-only` acima garante isso no build.
 */
export function criarClienteAdmin() {
  const { url } = supabaseEnv()
  const chaveServico = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!chaveServico) {
    throw new Error("Configure SUPABASE_SERVICE_ROLE_KEY no .env.local.")
  }
  return createClient<Database, "atendimento">(url, chaveServico, {
    db: { schema: "atendimento" },
    auth: { autoRefreshToken: false, persistSession: false },
  })
}

import { createBrowserClient } from "@supabase/ssr"

import type { Database } from "@/types/database"
import { supabaseEnv } from "./env"

/** Cliente para Client Components (sessão via cookies do navegador). */
export function criarClienteNavegador() {
  const { url, chave } = supabaseEnv()
  return createBrowserClient<Database, "atendimento">(url, chave, {
    db: { schema: "atendimento" },
  })
}

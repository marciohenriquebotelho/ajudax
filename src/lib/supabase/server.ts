import "server-only"

import { createServerClient } from "@supabase/ssr"
import { cookies } from "next/headers"
import { connection } from "next/server"

import type { Database } from "@/types/database"
import { supabaseEnv } from "./env"

/**
 * Cliente para Server Components, Server Actions e Route Handlers, com a
 * sessão do usuário logado (o RLS se aplica). Crie um por requisição.
 */
export async function criarClienteServidor() {
  // O cliente lê o relógio (Date.now) ao validar o token: com Cache Components,
  // isso só pode acontecer no tempo da requisição, nunca no prerender.
  await connection()
  const { url, chave } = supabaseEnv()
  const cookieStore = await cookies()

  return createServerClient<Database, "atendimento">(url, chave, {
    db: { schema: "atendimento" },
    cookies: {
      getAll() {
        return cookieStore.getAll()
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          )
        } catch {
          // Chamado de um Server Component: o proxy já renova a sessão.
        }
      },
    },
  })
}

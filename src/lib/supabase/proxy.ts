import { createServerClient } from "@supabase/ssr"
import { NextResponse, type NextRequest } from "next/server"

import type { Database } from "@/types/database"
import { supabaseEnv } from "./env"

/** Rotas acessíveis sem sessão. */
const ROTAS_PUBLICAS = ["/login", "/recuperar-senha", "/auth"]

/** Troca obrigatória de quem entrou com a senha padrão (marca `trocar_senha`). */
const ROTA_TROCAR_SENHA = "/trocar-senha"

const AREA: Record<string, string> = {
  super_admin: "/plataforma",
  interno: "/app",
  solicitante: "/portal",
}

function ehPublica(caminho: string) {
  return ROTAS_PUBLICAS.some((r) => caminho === r || caminho.startsWith(`${r}/`))
}

/**
 * Renova a sessão do Supabase em toda requisição e faz o roteamento grosso:
 * - sem sessão em rota protegida → /login
 * - com sessão em /login ou "/" → área do perfil
 * A checagem fina (perfil certo para cada área) fica nos layouts.
 */
export async function atualizarSessao(request: NextRequest) {
  const { url, chave } = supabaseEnv()
  let resposta = NextResponse.next({ request })

  const supabase = createServerClient<Database, "atendimento">(url, chave, {
    db: { schema: "atendimento" },
    cookies: {
      getAll() {
        return request.cookies.getAll()
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
        resposta = NextResponse.next({ request })
        cookiesToSet.forEach(({ name, value, options }) =>
          resposta.cookies.set(name, value, options)
        )
        Object.entries(headers).forEach(([k, v]) => resposta.headers.set(k, v))
      },
    },
  })

  // Não coloque código entre a criação do cliente e esta chamada.
  const { data } = await supabase.auth.getClaims()
  const autenticado = Boolean(data?.claims?.sub)
  const caminho = request.nextUrl.pathname

  const redirecionar = (destino: string, busca?: Record<string, string>) => {
    const alvo = request.nextUrl.clone()
    alvo.pathname = destino
    alvo.search = busca ? `?${new URLSearchParams(busca)}` : ""
    const r = NextResponse.redirect(alvo)
    resposta.cookies.getAll().forEach((c) => r.cookies.set(c))
    return r
  }

  if (!autenticado) {
    if (ehPublica(caminho)) return resposta
    // Guarda o destino (ex.: link "Ver chamado" do e-mail) para depois do login
    return caminho === "/"
      ? redirecionar("/login")
      : redirecionar("/login", { proximo: caminho + request.nextUrl.search })
  }

  // Entrou com a senha padrão: só sai de /trocar-senha depois de criar a própria
  if (data?.claims?.app_metadata?.trocar_senha === true) {
    return caminho === ROTA_TROCAR_SENHA || caminho.startsWith("/auth/")
      ? resposta
      : redirecionar(ROTA_TROCAR_SENHA)
  }
  if (caminho === ROTA_TROCAR_SENHA) return redirecionar("/")

  if (caminho === "/" || caminho === "/login") {
    const { data: perfil } = await supabase.schema("administracao").rpc("meu_perfil")
    const tipo = perfil?.[0]?.tipo
    return redirecionar(tipo && AREA[tipo] ? AREA[tipo] : "/sem-acesso")
  }

  return resposta
}

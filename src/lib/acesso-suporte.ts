import "server-only"

import { cookies } from "next/headers"
import { z } from "zod"

/**
 * Acesso de suporte: o super admin entra na área interna de uma empresa
 * logado como um administrador dela (link mágico gerado no servidor, sem
 * e-mail). A sessão dele fica guardada neste cookie httpOnly para voltar à
 * plataforma sem digitar a senha.
 *
 * O cookie só vale enquanto a sessão atual for a do administrador acessado
 * (`alvo`): se outra pessoa entrar no mesmo navegador, ele é ignorado.
 */
const COOKIE = "ajudax_suporte"
const DURACAO_SEGUNDOS = 8 * 60 * 60

const esquema = z.object({
  /** refresh token da sessão do super admin */
  retorno: z.string().min(1),
  /** auth.users.id do administrador acessado */
  alvo: z.uuid(),
  empresaNome: z.string(),
  superAdminNome: z.string(),
})

export type AcessoSuporte = z.infer<typeof esquema>

export async function gravarAcessoSuporte(dados: AcessoSuporte) {
  const cookieStore = await cookies()
  cookieStore.set(COOKIE, JSON.stringify(dados), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: DURACAO_SEGUNDOS,
  })
}

/** Acesso de suporte em andamento para o usuário logado (`userId`), ou null. */
export async function lerAcessoSuporte(userId: string | null | undefined): Promise<AcessoSuporte | null> {
  if (!userId) return null
  const cookieStore = await cookies()
  const bruto = cookieStore.get(COOKIE)?.value
  if (!bruto) return null
  try {
    const valido = esquema.safeParse(JSON.parse(bruto))
    return valido.success && valido.data.alvo === userId ? valido.data : null
  } catch {
    return null
  }
}

export async function apagarAcessoSuporte() {
  const cookieStore = await cookies()
  cookieStore.delete(COOKIE)
}

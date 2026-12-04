import "server-only"

import { cache } from "react"
import { redirect } from "next/navigation"

import { lerAcessoSuporte } from "@/lib/acesso-suporte"
import { ehPerfil, type Perfil, type TipoSessao } from "@/lib/dominios"
import { criarClienteServidor } from "@/lib/supabase/server"

export type SessaoInterna = {
  tipo: "interno"
  usuarioId: number
  nome: string
  email: string
  perfil: Perfil
  empresaId: number
  empresaNome: string
  disponivel: boolean
}

export type SessaoSolicitante = {
  tipo: "solicitante"
  usuarioId: number
  nome: string
  email: string
  empresaId: number
  empresaNome: string
  clienteId: number
  clienteNome: string
  gerente: boolean
}

export type SessaoSuperAdmin = {
  tipo: "super_admin"
  nome: string
  email: string
}

export type Sessao = SessaoInterna | SessaoSolicitante | SessaoSuperAdmin

/** Rota inicial de cada tipo de sessão. */
export const AREA_DA_SESSAO: Record<TipoSessao, string> = {
  super_admin: "/plataforma",
  interno: "/app",
  solicitante: "/portal",
}

/**
 * Sessão atual (uma chamada por requisição, deduplicada pelo React `cache`).
 * - `null`: não autenticado.
 * - `"sem_acesso"`: autenticado, mas sem cadastro ativo (ou empresa inativa).
 */
export const obterSessao = cache(async (): Promise<Sessao | null | "sem_acesso"> => {
  const supabase = await criarClienteServidor()
  const { data: claims } = await supabase.auth.getClaims()
  if (!claims?.claims?.sub) return null

  const { data, error } = await supabase.schema("administracao").rpc("meu_perfil")
  if (error) throw new Error(`Não foi possível carregar o perfil: ${error.message}`)

  const p = data?.[0]
  if (!p) return "sem_acesso"

  if (p.tipo === "super_admin") {
    return { tipo: "super_admin", nome: p.nome, email: p.email }
  }
  if (p.tipo === "interno" && ehPerfil(p.perfil)) {
    return {
      tipo: "interno",
      usuarioId: p.usuario_id,
      nome: p.nome,
      email: p.email,
      perfil: p.perfil,
      empresaId: p.empresa_id,
      empresaNome: p.empresa_nome,
      disponivel: p.disponivel,
    }
  }
  if (p.tipo === "solicitante") {
    return {
      tipo: "solicitante",
      usuarioId: p.usuario_id,
      nome: p.nome,
      email: p.email,
      empresaId: p.empresa_id,
      empresaNome: p.empresa_nome,
      clienteId: p.cliente_id,
      clienteNome: p.cliente_nome,
      gerente: p.gerente,
    }
  }
  return "sem_acesso"
})

// Métodos que o Supabase Auth grava no `amr` quando a sessão nasce de um link de e-mail.
const METODOS_DE_LINK = new Set(["invite", "recovery", "otp", "magiclink", "email/signup"])
const VALIDADE_LINK_SEGUNDOS = 30 * 60

/**
 * A sessão atual foi aberta por um link de convite ou recuperação há pouco tempo?
 * Usa o `amr` do token (assinado pelo Supabase): quem entrou com senha não passa,
 * então "Definir senha" não troca a senha de outra conta que esteja logada.
 */
export async function sessaoVeioDeLink(): Promise<boolean> {
  const supabase = await criarClienteServidor()
  const { data } = await supabase.auth.getClaims()
  const amr = data?.claims?.amr
  if (!amr?.length) return false
  // Acesso de suporte também nasce de link mágico, mas não troca a senha do administrador
  if (await lerAcessoSuporte(data?.claims?.sub)) return false

  const agora = Date.now() / 1000
  return amr.some((entrada) =>
    typeof entrada === "string"
      ? METODOS_DE_LINK.has(entrada)
      : METODOS_DE_LINK.has(entrada.method) && agora - entrada.timestamp < VALIDADE_LINK_SEGUNDOS
  )
}

/** Garante o tipo de sessão da área; redireciona para a área certa se não for. */
export async function exigirSessao<T extends TipoSessao>(
  tipo: T
): Promise<Extract<Sessao, { tipo: T }>> {
  const sessao = await obterSessao()
  if (sessao === null) redirect("/login")
  if (sessao === "sem_acesso") redirect("/sem-acesso")
  if (sessao.tipo !== tipo) redirect(AREA_DA_SESSAO[sessao.tipo])
  return sessao as Extract<Sessao, { tipo: T }>
}

/** Para a área interna: exige um dos perfis (ex.: relatórios = supervisor/administrador). */
export async function exigirPerfil(...perfis: Perfil[]): Promise<SessaoInterna> {
  const sessao = await exigirSessao("interno")
  if (!perfis.includes(sessao.perfil)) redirect("/app")
  return sessao
}

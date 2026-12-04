"use server"

import { redirect } from "next/navigation"

import type { ResultadoAcao } from "@/lib/acoes"
import { apagarAcessoSuporte, gravarAcessoSuporte, lerAcessoSuporte } from "@/lib/acesso-suporte"
import { exigirSessao } from "@/lib/sessao"
import { criarClienteAdmin } from "@/lib/supabase/admin"
import { criarClienteServidor } from "@/lib/supabase/server"

/**
 * Entra na área interna da empresa como um administrador ativo dela.
 * Escolhe quem já entrou no Ajudax (o acesso mais recente primeiro) e não
 * está obrigado a trocar a senha. Tudo o que for feito fica no nome dele.
 */
export async function acessarEmpresa(empresaId: number): Promise<ResultadoAcao> {
  const sessao = await exigirSessao("super_admin")
  if (!Number.isSafeInteger(empresaId) || empresaId <= 0) return { erro: "Empresa inválida." }

  const supabase = await criarClienteServidor()
  const adm = supabase.schema("administracao")
  const [empresas, usuarios] = await Promise.all([
    adm.rpc("empresas_plataforma"),
    adm.rpc("usuarios_empresa_plataforma", { p_empresa: empresaId }),
  ])
  if (empresas.error || usuarios.error) return { erro: "Não foi possível carregar a empresa." }
  const empresa = empresas.data.find((e) => e.id === empresaId)
  if (!empresa) return { erro: "Empresa não encontrada." }
  if (!empresa.ativo) return { erro: "A empresa está inativa. Ative-a para acessar." }

  let admin: ReturnType<typeof criarClienteAdmin>
  try {
    admin = criarClienteAdmin()
  } catch {
    return { erro: "O servidor está sem a chave de serviço do Supabase (SUPABASE_SERVICE_ROLE_KEY)." }
  }

  const candidatos = usuarios.data
    .filter((u) => u.ativo && u.perfil === "administrador" && !u.convite_pendente)
    .sort((a, b) => (b.ultimo_acesso_em ?? "").localeCompare(a.ultimo_acesso_em ?? ""))
  let alvo: { userId: string; email: string; nome: string } | null = null
  for (const c of candidatos) {
    const { data } = await admin.auth.admin.getUserById(c.user_id)
    const bloqueado = data.user?.banned_until && new Date(data.user.banned_until) > new Date()
    if (data.user && !bloqueado && data.user.app_metadata?.trocar_senha !== true) {
      alvo = { userId: c.user_id, email: c.email, nome: c.nome }
      break
    }
  }
  if (!alvo) {
    return { erro: "A empresa não tem administrador ativo que já tenha entrado no Ajudax." }
  }

  // Guarda a sessão do super admin antes de trocá-la, para poder voltar
  const { data: atual } = await supabase.auth.getSession()
  if (!atual.session) return { erro: "Sua sessão expirou. Entre novamente." }

  const { data: link, error: erroLink } = await admin.auth.admin.generateLink({
    type: "magiclink",
    email: alvo.email,
  })
  if (erroLink) return { erro: "Não foi possível gerar o acesso. Tente novamente." }

  const { error: erroAcesso } = await supabase.auth.verifyOtp({
    type: "magiclink",
    token_hash: link.properties.hashed_token,
  })
  if (erroAcesso) return { erro: "Não foi possível entrar na empresa. Tente novamente." }

  await gravarAcessoSuporte({
    retorno: atual.session.refresh_token,
    alvo: alvo.userId,
    empresaNome: empresa.nome,
    superAdminNome: sessao.nome,
  })
  console.info(`[suporte] ${sessao.email} acessou "${empresa.nome}" como ${alvo.email}`)
  redirect("/app")
}

/** Encerra o acesso à empresa e restaura a sessão do super admin. */
export async function voltarParaPlataforma() {
  const supabase = await criarClienteServidor()
  const { data } = await supabase.auth.getClaims()
  const acesso = await lerAcessoSuporte(data?.claims?.sub)

  // Encerra só a sessão do administrador neste navegador
  await supabase.auth.signOut({ scope: "local" })
  await apagarAcessoSuporte()
  if (!acesso) redirect("/login")

  const { error } = await supabase.auth.refreshSession({ refresh_token: acesso.retorno })
  redirect(error ? "/login" : "/plataforma/empresas")
}

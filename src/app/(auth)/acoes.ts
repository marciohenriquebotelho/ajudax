"use server"

import { redirect } from "next/navigation"
import { z } from "zod"

import { apagarAcessoSuporte } from "@/lib/acesso-suporte"
import { sessaoVeioDeLink } from "@/lib/sessao"
import { criarClienteAdmin } from "@/lib/supabase/admin"
import { criarClienteServidor } from "@/lib/supabase/server"

export type ResultadoAcao = { erro?: string; ok?: string } | undefined

const ERRO_LINK = 'O link expirou ou já foi usado. Peça um novo em "Esqueci minha senha".'

const esquemaLogin = z.object({
  email: z.email("Informe um e-mail válido."),
  senha: z.string().min(1, "Informe a senha."),
})

function traduzirErroAuth(mensagem: string) {
  const m = mensagem.toLowerCase()
  if (m.includes("invalid login credentials")) return "E-mail ou senha incorretos."
  if (m.includes("email not confirmed")) return "Confirme seu e-mail pelo link do convite antes de entrar."
  if (m.includes("rate limit") || m.includes("too many")) return "Muitas tentativas. Aguarde alguns minutos."
  if (m.includes("same") && m.includes("password")) return "A nova senha precisa ser diferente da anterior."
  if (m.includes("weak") || m.includes("at least")) return "Senha fraca. Use pelo menos 8 caracteres."
  if (m.includes("session missing") || m.includes("session_not_found") || m.includes("jwt")) {
    return ERRO_LINK
  }
  console.error("[auth] erro não traduzido:", mensagem)
  return "Não foi possível concluir. Tente novamente."
}

/** Só caminhos internos das áreas logadas: evita redirecionamento aberto. */
function destinoSeguro(proximo: string | null | undefined) {
  if (!proximo || !proximo.startsWith("/") || proximo.startsWith("//")) return "/"
  return /^\/(app|portal|plataforma)(\/|\?|$)/.test(proximo) ? proximo : "/"
}


export async function entrar(dados: { email: string; senha: string }, proximo?: string | null): Promise<ResultadoAcao> {
  const valido = esquemaLogin.safeParse(dados)
  if (!valido.success) return { erro: valido.error.issues[0]?.message }

  const supabase = await criarClienteServidor()
  const { error } = await supabase.auth.signInWithPassword({
    email: valido.data.email,
    password: valido.data.senha,
  })
  if (error) return { erro: traduzirErroAuth(error.message) }

  // Sem destino, o proxy decide a área (interna, portal ou plataforma) pelo perfil;
  // com destino de outra área, o layout dela redireciona para a certa.
  redirect(destinoSeguro(proximo))
}

export async function sair() {
  const supabase = await criarClienteServidor()
  await supabase.auth.signOut()
  await apagarAcessoSuporte()
  redirect("/login")
}

const esquemaRecuperacao = z.object({ email: z.email("Informe um e-mail válido.") })

export async function enviarRecuperacao(dados: { email: string }): Promise<ResultadoAcao> {
  const valido = esquemaRecuperacao.safeParse(dados)
  if (!valido.success) return { erro: valido.error.issues[0]?.message }

  const supabase = await criarClienteServidor()
  const appUrl = process.env.APP_URL ?? "http://localhost:3000"
  const { error } = await supabase.auth.resetPasswordForEmail(valido.data.email, {
    redirectTo: `${appUrl}/definir-senha`,
  })
  // Resposta igual com ou sem conta, para não revelar quais e-mails existem.
  if (error && !error.message.toLowerCase().includes("not found")) {
    return { erro: traduzirErroAuth(error.message) }
  }
  return { ok: "Se o e-mail estiver cadastrado, você receberá um link para definir uma nova senha." }
}

const esquemaSenha = z
  .object({
    senha: z.string().min(8, "Use pelo menos 8 caracteres."),
    confirmacao: z.string(),
  })
  .refine((d) => d.senha === d.confirmacao, {
    message: "As senhas não conferem.",
    path: ["confirmacao"],
  })

const esquemaAlteracao = z
  .object({
    atual: z.string().min(1, "Informe a senha atual."),
    senha: z.string().min(8, "Use pelo menos 8 caracteres."),
    confirmacao: z.string(),
  })
  .refine((d) => d.senha === d.confirmacao, {
    message: "As senhas não conferem.",
    path: ["confirmacao"],
  })
  .refine((d) => d.senha !== d.atual, {
    message: "A nova senha precisa ser diferente da atual.",
    path: ["senha"],
  })

/** Troca de senha de quem está logado: confere a senha atual antes de alterar. */
export async function alterarSenha(dados: {
  atual: string
  senha: string
  confirmacao: string
}): Promise<ResultadoAcao> {
  const valido = esquemaAlteracao.safeParse(dados)
  if (!valido.success) return { erro: valido.error.issues[0]?.message }

  const supabase = await criarClienteServidor()
  const { data } = await supabase.auth.getUser()
  if (!data.user?.email) return { erro: "Sua sessão expirou. Entre novamente." }

  const { error: erroAtual } = await supabase.auth.signInWithPassword({
    email: data.user.email,
    password: valido.data.atual,
  })
  if (erroAtual) return { erro: "Senha atual incorreta." }

  const { error } = await supabase.auth.updateUser({ password: valido.data.senha })
  if (error) return { erro: traduzirErroAuth(error.message) }
  return { ok: "Senha alterada." }
}

/**
 * Primeiro acesso com a senha padrão: troca a senha e tira a marca
 * `trocar_senha` do app_metadata (só a service role altera). Renova a sessão
 * para o token novo, sem a marca, liberar o proxy.
 */
export async function trocarSenhaInicial(dados: {
  senha: string
  confirmacao: string
}): Promise<ResultadoAcao> {
  const valido = esquemaSenha.safeParse(dados)
  if (!valido.success) return { erro: valido.error.issues[0]?.message }

  const supabase = await criarClienteServidor()
  const { data } = await supabase.auth.getClaims()
  const usuarioId = data?.claims?.sub
  if (!usuarioId) return { erro: "Sua sessão expirou. Entre novamente." }
  if (data.claims.app_metadata?.trocar_senha !== true) redirect("/")

  const { error } = await supabase.auth.updateUser({ password: valido.data.senha })
  if (error) return { erro: traduzirErroAuth(error.message) }

  let admin: ReturnType<typeof criarClienteAdmin>
  try {
    admin = criarClienteAdmin()
  } catch {
    return { erro: "O servidor está sem a chave de serviço do Supabase (SUPABASE_SERVICE_ROLE_KEY)." }
  }
  const { error: erroMarca } = await admin.auth.admin.updateUserById(usuarioId, {
    app_metadata: { trocar_senha: false },
  })
  if (erroMarca) return { erro: "Senha alterada, mas não foi possível liberar o acesso. Tente novamente." }

  await supabase.auth.refreshSession()
  redirect("/")
}

export async function definirSenha(dados: {
  senha: string
  confirmacao: string
}): Promise<ResultadoAcao> {
  const valido = esquemaSenha.safeParse(dados)
  if (!valido.success) return { erro: valido.error.issues[0]?.message }
  if (!(await sessaoVeioDeLink())) return { erro: ERRO_LINK }

  const supabase = await criarClienteServidor()
  const { error } = await supabase.auth.updateUser({ password: valido.data.senha })
  if (error) return { erro: traduzirErroAuth(error.message) }
  redirect("/")
}

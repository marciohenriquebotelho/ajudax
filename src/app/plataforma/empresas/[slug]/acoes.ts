"use server"

import { refresh } from "next/cache"
import { z } from "zod"

import { mensagemErro, primeiroErro, type ResultadoAcao } from "@/lib/acoes"
import { convidarUsuario, reenviarAcesso } from "@/lib/convites"
import { PERFIS } from "@/lib/dominios"
import { exigirSessao } from "@/lib/sessao"
import { criarClienteAdmin } from "@/lib/supabase/admin"
import { criarClienteServidor } from "@/lib/supabase/server"

const id = z.number().int().positive()
const senha = z.string().min(8, "Use pelo menos 8 caracteres.").max(72, "Use até 72 caracteres.")

const base = {
  nome: z.string().trim().min(1, "Informe o nome.").max(120, "Use até 120 caracteres."),
  perfil: z.enum(PERFIS, { error: "Escolha o perfil." }),
  setores: z.array(id),
}

const esquemaNovo = z.object({
  ...base,
  email: z.email("Informe um e-mail válido.").trim().toLowerCase(),
  // Vazio: convite por e-mail. Preenchida: acesso criado com senha provisória.
  senhaProvisoria: senha.or(z.literal("")),
})

const esquemaEdicao = z.object({ ...base, id, ativo: z.boolean() })

function exigeSetor(perfil: string, setores: number[]) {
  return perfil !== "administrador" && setores.length === 0
    ? "Atendentes e supervisores precisam de ao menos um setor."
    : null
}

/**
 * Usuário da empresa pela RPC da plataforma (que confere o super admin).
 * Nunca confia no e-mail ou user_id vindos do navegador.
 */
async function usuarioDaEmpresa(empresaId: number, usuarioId: number) {
  const supabase = await criarClienteServidor()
  const { data, error } = await supabase
    .schema("administracao")
    .rpc("usuarios_empresa_plataforma", { p_empresa: empresaId })
  if (error) return { erro: mensagemErro(error, "Não foi possível carregar o usuário.") }
  const usuario = data.find((u) => u.id === usuarioId)
  return usuario ? { usuario } : { erro: "Usuário não encontrado nesta empresa." }
}

export async function adicionarUsuario(
  empresaId: number,
  dados: z.input<typeof esquemaNovo>
): Promise<ResultadoAcao> {
  await exigirSessao("super_admin")
  const empresa = id.safeParse(empresaId)
  const valido = esquemaNovo.safeParse(dados)
  if (!empresa.success) return { erro: "Empresa inválida." }
  if (!valido.success) return { erro: primeiroErro(valido.error) }
  const d = valido.data
  const semSetor = exigeSetor(d.perfil, d.setores)
  if (semSetor) return { erro: semSetor }

  // Service role: o super admin não insere usuarios_internos pelo RLS.
  // As FKs compostas (empresa_id, setor_id) impedem setor de outra empresa.
  const erro = await convidarUsuario(
    d.email,
    d.nome,
    async (admin, userId) => {
      const adm = admin.schema("administracao")
      const { data: membro, error } = await adm
        .from("usuarios_internos")
        .insert({ user_id: userId, empresa_id: empresa.data, nome: d.nome, email: d.email, perfil: d.perfil })
        .select("id")
        .single()
      if (error) return mensagemErro(error, "Não foi possível cadastrar o usuário.")
      if (d.setores.length) {
        const { error: erroSetores } = await adm.from("usuario_setores").insert(
          d.setores.map((setor_id) => ({ empresa_id: empresa.data, usuario_id: membro.id, setor_id }))
        )
        if (erroSetores) return "Não foi possível vincular os setores."
      }
      return null
    },
    d.senhaProvisoria || null
  )
  if (erro) return { erro }
  refresh()
  return {
    ok: d.senhaProvisoria
      ? `Usuário criado. ${d.email} troca a senha provisória no primeiro acesso.`
      : `Convite enviado para ${d.email}.`,
  }
}

export async function atualizarUsuario(dados: z.input<typeof esquemaEdicao>): Promise<ResultadoAcao> {
  await exigirSessao("super_admin")
  const valido = esquemaEdicao.safeParse(dados)
  if (!valido.success) return { erro: primeiroErro(valido.error) }
  const d = valido.data
  const semSetor = exigeSetor(d.perfil, d.setores)
  if (semSetor) return { erro: semSetor }

  const supabase = await criarClienteServidor()
  const { error } = await supabase.schema("administracao").rpc("atualizar_usuario_plataforma", {
    p_usuario: d.id,
    p_nome: d.nome,
    p_perfil: d.perfil,
    p_ativo: d.ativo,
    p_setores: d.setores,
  })
  if (error) return { erro: mensagemErro(error) }
  refresh()
  return { ok: "Usuário atualizado." }
}

/** Manda o e-mail de definição de senha (serve para convite pendente e para redefinição). */
export async function enviarRedefinicao(empresaId: number, usuarioId: number): Promise<ResultadoAcao> {
  await exigirSessao("super_admin")
  const { usuario, erro } = await usuarioDaEmpresa(empresaId, usuarioId)
  if (!usuario) return { erro }

  const erroEnvio = await reenviarAcesso(usuario.email)
  return erroEnvio ? { erro: erroEnvio } : { ok: `E-mail de redefinição enviado para ${usuario.email}.` }
}

/**
 * Troca a senha por uma provisória e marca `trocar_senha`: o proxy obriga
 * a pessoa a escolher uma nova senha no próximo acesso.
 */
export async function definirSenhaProvisoria(
  empresaId: number,
  usuarioId: number,
  senhaProvisoria: string
): Promise<ResultadoAcao> {
  await exigirSessao("super_admin")
  const valida = senha.safeParse(senhaProvisoria)
  if (!valida.success) return { erro: primeiroErro(valida.error) }
  const { usuario, erro } = await usuarioDaEmpresa(empresaId, usuarioId)
  if (!usuario) return { erro }

  let admin: ReturnType<typeof criarClienteAdmin>
  try {
    admin = criarClienteAdmin()
  } catch {
    return { erro: "O servidor está sem a chave de serviço do Supabase (SUPABASE_SERVICE_ROLE_KEY)." }
  }
  const { error } = await admin.auth.admin.updateUserById(usuario.user_id, {
    password: valida.data,
    // Quem nunca entrou ainda não confirmou o e-mail do convite
    email_confirm: true,
    app_metadata: { trocar_senha: true },
  })
  if (error) return { erro: "Não foi possível redefinir a senha. Tente novamente." }
  refresh()
  return { ok: `Senha provisória definida. ${usuario.email} escolhe uma nova no próximo acesso.` }
}

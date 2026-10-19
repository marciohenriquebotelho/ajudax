"use server"

import { refresh } from "next/cache"
import { z } from "zod"

import { mensagemErro, primeiroErro, type ResultadoAcao } from "@/lib/acoes"
import { contextoAdmin } from "@/lib/contexto"
import { convidarUsuario, reenviarAcesso } from "@/lib/convites"
import { PERFIS } from "@/lib/dominios"

const base = {
  nome: z.string().trim().min(1, "Informe o nome.").max(120, "Use até 120 caracteres."),
  perfil: z.enum(PERFIS, { error: "Escolha o perfil." }),
  setores: z.array(z.number().int().positive()),
}

const esquemaConvite = z.object({
  ...base,
  email: z.email("Informe um e-mail válido.").trim().toLowerCase(),
})

const esquemaEdicao = z.object({ ...base, id: z.number().int().positive(), ativo: z.boolean() })

function exigeSetor(perfil: string, setores: number[]) {
  return perfil !== "administrador" && setores.length === 0
    ? "Atendentes e supervisores precisam de ao menos um setor."
    : null
}

export async function convidarMembro(dados: z.input<typeof esquemaConvite>): Promise<ResultadoAcao> {
  const { sessao } = await contextoAdmin()
  const valido = esquemaConvite.safeParse(dados)
  if (!valido.success) return { erro: primeiroErro(valido.error) }
  const d = valido.data
  const semSetor = exigeSetor(d.perfil, d.setores)
  if (semSetor) return { erro: semSetor }

  // A service role ignora o RLS: a empresa vem sempre da sessão do administrador.
  const erro = await convidarUsuario(d.email, d.nome, async (admin, userId) => {
    const adm = admin.schema("administracao")
    const { data: membro, error } = await adm
      .from("usuarios_internos")
      .insert({ user_id: userId, empresa_id: sessao.empresaId, nome: d.nome, email: d.email, perfil: d.perfil })
      .select("id")
      .single()
    if (error) return mensagemErro(error, "Não foi possível cadastrar o usuário.")
    if (d.setores.length) {
      const { error: erroSetores } = await adm.from("usuario_setores").insert(
        d.setores.map((setor_id) => ({ empresa_id: sessao.empresaId, usuario_id: membro.id, setor_id }))
      )
      if (erroSetores) return "Não foi possível vincular os setores."
    }
    return null
  })
  if (erro) return { erro }
  refresh()
  return { ok: `Convite enviado para ${d.email}.` }
}

export async function atualizarMembro(dados: z.input<typeof esquemaEdicao>): Promise<ResultadoAcao> {
  const { sessao, adm } = await contextoAdmin()
  const valido = esquemaEdicao.safeParse(dados)
  if (!valido.success) return { erro: primeiroErro(valido.error) }
  const { id, setores, ...campos } = valido.data
  const semSetor = exigeSetor(campos.perfil, setores)
  if (semSetor) return { erro: semSetor }

  const { error } = await adm.from("usuarios_internos").update(campos).eq("id", id)
  if (error) return { erro: mensagemErro(error) }

  const { data: atuais, error: erroLeitura } = await adm
    .from("usuario_setores")
    .select("setor_id")
    .eq("usuario_id", id)
  if (erroLeitura) return { erro: mensagemErro(erroLeitura) }
  const jaTem = new Set(atuais.map((s) => s.setor_id))
  const remover = [...jaTem].filter((s) => !setores.includes(s))
  const incluir = setores.filter((s) => !jaTem.has(s))

  if (remover.length) {
    const { error: e } = await adm.from("usuario_setores").delete().eq("usuario_id", id).in("setor_id", remover)
    if (e) return { erro: mensagemErro(e) }
  }
  if (incluir.length) {
    const { error: e } = await adm
      .from("usuario_setores")
      .insert(incluir.map((setor_id) => ({ empresa_id: sessao.empresaId, usuario_id: id, setor_id })))
    if (e) return { erro: mensagemErro(e) }
  }
  refresh()
  return { ok: "Usuário atualizado." }
}

export async function reenviarConviteMembro(email: string): Promise<ResultadoAcao> {
  await contextoAdmin()
  const erro = await reenviarAcesso(email)
  return erro ? { erro } : { ok: `Acesso reenviado para ${email}.` }
}

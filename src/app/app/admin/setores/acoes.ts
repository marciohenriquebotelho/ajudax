"use server"

import { refresh } from "next/cache"
import { z } from "zod"

import { mensagemErro, primeiroErro, type ResultadoAcao } from "@/lib/acoes"
import { contextoAdmin } from "@/lib/contexto"

const esquema = z.object({
  id: z.number().int().positive().optional(),
  nome: z.string().trim().min(1, "Informe o nome.").max(80, "Use até 80 caracteres."),
  ativo: z.boolean(),
  // Setor principal ao qual pertence (null = é um setor principal). Dois níveis: o banco valida.
  // Ausente (tela aberta antes da atualização): mantém o pai atual na edição.
  setor_pai_id: z.number().int().positive().nullable().optional(),
  // Status aplicado ao chamado transferido para este setor (null = mantém o status)
  statusPadraoId: z.number().int().positive().nullable(),
})

export async function salvarSetor(dados: z.input<typeof esquema>): Promise<ResultadoAcao> {
  const { sessao, adm, atd } = await contextoAdmin()
  const valido = esquema.safeParse(dados)
  if (!valido.success) return { erro: primeiroErro(valido.error) }
  const { id, statusPadraoId, ...campos } = valido.data

  let setorId = id
  if (id) {
    const { error } = await adm.from("setores").update(campos).eq("id", id)
    if (error) return { erro: mensagemErro(error) }
  } else {
    const { data, error } = await adm
      .from("setores")
      .insert({ ...campos, empresa_id: sessao.empresaId })
      .select("id")
      .single()
    if (error) return { erro: mensagemErro(error) }
    setorId = data.id
  }

  const { error: erroStatus } = statusPadraoId
    ? await atd
        .from("setor_status_padrao")
        .upsert({ empresa_id: sessao.empresaId, setor_id: setorId!, status_id: statusPadraoId })
    : await atd.from("setor_status_padrao").delete().eq("setor_id", setorId!)
  if (erroStatus) {
    refresh()
    return { erro: mensagemErro(erroStatus, "Setor salvo, mas não foi possível definir o status padrão.") }
  }

  refresh()
  return { ok: id ? "Setor atualizado." : "Setor criado." }
}

export async function excluirSetor(id: number): Promise<ResultadoAcao> {
  const { adm } = await contextoAdmin()
  // O banco recusa (com a lista do que está ligado) quando há vínculos
  const { error, count } = await adm.from("setores").delete({ count: "exact" }).eq("id", id)
  if (error) return { erro: mensagemErro(error, "Não foi possível excluir.") }
  if (!count) return { erro: "Registro não encontrado." }
  refresh()
  return { ok: "Setor excluído." }
}

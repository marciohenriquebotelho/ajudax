"use server"

import { refresh } from "next/cache"
import { z } from "zod"

import { mensagemErro, primeiroErro, type ResultadoAcao } from "@/lib/acoes"
import { contextoAdmin } from "@/lib/contexto"

const esquema = z.object({
  id: z.number().int().positive().optional(),
  nome: z.string().trim().min(1, "Informe o nome.").max(120, "Use até 120 caracteres."),
  descricao: z.string().trim().max(500, "Use até 500 caracteres.").transform((v) => v || null),
  setor_id: z.number().int().positive().nullable(),
  ativo: z.boolean(),
})

export async function salvarProduto(dados: z.input<typeof esquema>): Promise<ResultadoAcao> {
  const { sessao, adm } = await contextoAdmin()
  const valido = esquema.safeParse(dados)
  if (!valido.success) return { erro: primeiroErro(valido.error) }
  const { id, ...campos } = valido.data

  const { error } = id
    ? await adm.from("produtos").update(campos).eq("id", id)
    : await adm.from("produtos").insert({ ...campos, empresa_id: sessao.empresaId })
  if (error) return { erro: mensagemErro(error) }
  refresh()
  return { ok: id ? "Produto atualizado." : "Produto criado." }
}

export async function excluirProduto(id: number): Promise<ResultadoAcao> {
  const { adm } = await contextoAdmin()
  // O banco recusa (com a lista do que está ligado) quando há vínculos
  const { error, count } = await adm.from("produtos").delete({ count: "exact" }).eq("id", id)
  if (error) return { erro: mensagemErro(error, "Não foi possível excluir.") }
  if (!count) return { erro: "Registro não encontrado." }
  refresh()
  return { ok: "Produto excluído." }
}

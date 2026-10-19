"use server"

import { refresh } from "next/cache"
import { z } from "zod"

import { mensagemErro, primeiroErro, type ResultadoAcao } from "@/lib/acoes"
import { contextoAdmin } from "@/lib/contexto"

const esquema = z.object({
  id: z.number().int().positive().optional(),
  nome: z.string().trim().min(1, "Informe o nome.").max(40, "Use até 40 caracteres."),
  cor: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use uma cor no formato #RRGGBB."),
  ordem: z.number({ error: "Informe a ordem." }).int("Use um número inteiro."),
  padrao: z.boolean(),
  ativo: z.boolean(),
})

export async function salvarPrioridade(dados: z.input<typeof esquema>): Promise<ResultadoAcao> {
  const { sessao, atd } = await contextoAdmin()
  const valido = esquema.safeParse(dados)
  if (!valido.success) return { erro: primeiroErro(valido.error) }
  const { id, ...campos } = valido.data
  if (campos.padrao && !campos.ativo) return { erro: "A prioridade padrão precisa estar ativa." }

  const { error } = id
    ? await atd.from("prioridades").update(campos).eq("id", id)
    : await atd.from("prioridades").insert({ ...campos, empresa_id: sessao.empresaId })
  if (error) return { erro: mensagemErro(error) }
  refresh()
  return { ok: id ? "Prioridade atualizada." : "Prioridade criada." }
}

export async function excluirPrioridade(id: number): Promise<ResultadoAcao> {
  const { atd } = await contextoAdmin()
  // O banco recusa (com a lista do que está ligado) quando há vínculos
  const { error, count } = await atd.from("prioridades").delete({ count: "exact" }).eq("id", id)
  if (error) return { erro: mensagemErro(error, "Não foi possível excluir.") }
  if (!count) return { erro: "Registro não encontrado." }
  refresh()
  return { ok: "Prioridade excluída." }
}

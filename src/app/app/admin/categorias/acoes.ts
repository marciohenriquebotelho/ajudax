"use server"

import { refresh } from "next/cache"
import { z } from "zod"

import { mensagemErro, primeiroErro, type ResultadoAcao } from "@/lib/acoes"
import { contextoAdmin } from "@/lib/contexto"

const esquema = z.object({
  id: z.number().int().positive().optional(),
  nome: z.string().trim().min(1, "Informe o nome.").max(120, "Use até 120 caracteres."),
  setor_id: z.number().int().positive().nullable(),
  ordem: z.number({ error: "Informe a ordem." }).int("Use um número inteiro."),
  ativo: z.boolean(),
})

export async function salvarCategoria(dados: z.input<typeof esquema>): Promise<ResultadoAcao> {
  const { sessao, atd } = await contextoAdmin()
  const valido = esquema.safeParse(dados)
  if (!valido.success) return { erro: primeiroErro(valido.error) }
  const { id, ...campos } = valido.data

  const { error } = id
    ? await atd.from("categorias").update(campos).eq("id", id)
    : await atd.from("categorias").insert({ ...campos, empresa_id: sessao.empresaId })
  if (error) return { erro: mensagemErro(error) }
  refresh()
  return {
    ok: id ? "Categoria atualizada." : "Categoria criada. Defina os prazos em Políticas de SLA.",
  }
}

export async function excluirCategoria(id: number): Promise<ResultadoAcao> {
  const { atd } = await contextoAdmin()
  // O banco recusa (com a lista do que está ligado) quando há vínculos
  const { error, count } = await atd.from("categorias").delete({ count: "exact" }).eq("id", id)
  if (error) return { erro: mensagemErro(error, "Não foi possível excluir.") }
  if (!count) return { erro: "Registro não encontrado." }
  refresh()
  return { ok: "Categoria excluída." }
}

"use server"

import { refresh } from "next/cache"
import { z } from "zod"

import { mensagemErro, primeiroErro, type ResultadoAcao } from "@/lib/acoes"
import { contextoAdmin } from "@/lib/contexto"

const esquema = z.object({
  id: z.number().int().positive().optional(),
  nome: z.string().trim().min(1, "Informe o nome.").max(40, "Use até 40 caracteres."),
  ordem: z.number({ error: "Informe a ordem." }).int("Use um número inteiro."),
  ativo: z.boolean(),
})

export async function salvarCanal(dados: z.input<typeof esquema>): Promise<ResultadoAcao> {
  const { sessao, atd } = await contextoAdmin()
  const valido = esquema.safeParse(dados)
  if (!valido.success) return { erro: primeiroErro(valido.error) }
  const { id, ...campos } = valido.data

  const { error } = id
    ? await atd.from("canais_origem").update(campos).eq("id", id)
    : await atd.from("canais_origem").insert({ ...campos, empresa_id: sessao.empresaId })
  if (error) return { erro: mensagemErro(error) }
  refresh()
  return { ok: id ? "Canal atualizado." : "Canal criado." }
}

export async function excluirCanal(id: number): Promise<ResultadoAcao> {
  const { atd } = await contextoAdmin()
  const { error } = await atd.from("canais_origem").delete().eq("id", id)
  if (error) return { erro: mensagemErro(error, "Não foi possível excluir o canal.") }
  refresh()
  return { ok: "Canal excluído." }
}

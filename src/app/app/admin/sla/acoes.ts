"use server"

import { refresh } from "next/cache"
import { z } from "zod"

import { mensagemErro, primeiroErro, type ResultadoAcao } from "@/lib/acoes"
import { contextoAdmin } from "@/lib/contexto"
import { BASES_TEMPO_SLA } from "@/lib/dominios"

const esquemaPolitica = z.object({
  id: z.number().int().positive().optional(),
  nome: z.string().trim().min(1, "Informe o nome.").max(80, "Use até 80 caracteres."),
  base_tempo: z.enum(BASES_TEMPO_SLA, { error: "Escolha a base de tempo." }),
  padrao: z.boolean(),
})

export async function salvarPolitica(dados: z.input<typeof esquemaPolitica>): Promise<ResultadoAcao> {
  const { sessao, atd } = await contextoAdmin()
  const valido = esquemaPolitica.safeParse(dados)
  if (!valido.success) return { erro: primeiroErro(valido.error) }
  const { id, ...campos } = valido.data

  const { error } = id
    ? await atd.from("politicas_sla").update(campos).eq("id", id)
    : await atd.from("politicas_sla").insert({ ...campos, empresa_id: sessao.empresaId })
  if (error) return { erro: mensagemErro(error) }
  refresh()
  return { ok: id ? "Política atualizada." : "Política criada. Agora defina os prazos." }
}

export async function excluirPolitica(id: number): Promise<ResultadoAcao> {
  const { atd } = await contextoAdmin()
  const { error } = await atd.from("politicas_sla").delete().eq("id", id)
  if (error) return { erro: mensagemErro(error, "Não foi possível excluir a política.") }
  refresh()
  return { ok: "Política excluída." }
}

const minutos = z.number().int().positive("O prazo deve ser maior que zero.").nullable()
const esquemaPrazos = z.object({
  politicaId: z.number().int().positive(),
  prazos: z
    .array(
      z.object({
        categoria_id: z.number().int().positive(),
        primeira_resposta_min: minutos,
        resolucao_min: minutos,
      })
    )
    .superRefine((itens, ctx) => {
      for (const p of itens) {
        if ((p.primeira_resposta_min == null) !== (p.resolucao_min == null)) {
          ctx.addIssue({ code: "custom", message: "Preencha os dois prazos da categoria ou deixe os dois em branco." })
          return
        }
        if (p.primeira_resposta_min != null && p.resolucao_min! < p.primeira_resposta_min) {
          ctx.addIssue({ code: "custom", message: "O prazo de resolução não pode ser menor que o de 1ª resposta." })
          return
        }
      }
    }),
})

export async function salvarPrazos(dados: z.input<typeof esquemaPrazos>): Promise<ResultadoAcao> {
  const { sessao, atd } = await contextoAdmin()
  const valido = esquemaPrazos.safeParse(dados)
  if (!valido.success) return { erro: primeiroErro(valido.error) }
  const { politicaId, prazos } = valido.data

  const preenchidos = prazos
    .filter((p) => p.primeira_resposta_min != null)
    .map((p) => ({
      empresa_id: sessao.empresaId,
      politica_id: politicaId,
      categoria_id: p.categoria_id,
      primeira_resposta_min: p.primeira_resposta_min!,
      resolucao_min: p.resolucao_min!,
    }))
  const vazios = prazos.filter((p) => p.primeira_resposta_min == null).map((p) => p.categoria_id)

  if (preenchidos.length) {
    const { error } = await atd.from("prazos_sla").upsert(preenchidos, { onConflict: "politica_id,categoria_id" })
    if (error) return { erro: mensagemErro(error) }
  }
  if (vazios.length) {
    const { error } = await atd
      .from("prazos_sla")
      .delete()
      .eq("politica_id", politicaId)
      .in("categoria_id", vazios)
    if (error) return { erro: mensagemErro(error) }
  }
  refresh()
  return { ok: "Prazos salvos." }
}

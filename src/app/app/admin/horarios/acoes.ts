"use server"

import { refresh } from "next/cache"
import { z } from "zod"

import { mensagemErro, primeiroErro, type ResultadoAcao } from "@/lib/acoes"
import { contextoAdmin } from "@/lib/contexto"

const hora = z.string().regex(/^\d{2}:\d{2}$/, "Use o formato HH:MM.")

const esquemaIntervalo = z
  .object({
    dias: z.array(z.number().int().min(0).max(6)).min(1, "Escolha ao menos um dia."),
    inicio: hora,
    fim: hora,
  })
  .refine((d) => d.fim > d.inicio, { message: "O fim deve ser depois do início.", path: ["fim"] })

export async function adicionarIntervalo(dados: z.input<typeof esquemaIntervalo>): Promise<ResultadoAcao> {
  const { sessao, adm } = await contextoAdmin()
  const valido = esquemaIntervalo.safeParse(dados)
  if (!valido.success) return { erro: primeiroErro(valido.error) }
  const { dias, inicio, fim } = valido.data

  // Intervalos sobrepostos contariam o mesmo minuto duas vezes no SLA
  const { data: existentes, error: erroLeitura } = await adm
    .from("horarios_atendimento")
    .select("dia_semana, inicio, fim")
    .in("dia_semana", dias)
  if (erroLeitura) return { erro: mensagemErro(erroLeitura) }
  const conflito = existentes.find((h) => inicio < h.fim.slice(0, 5) && fim > h.inicio.slice(0, 5))
  if (conflito) {
    return { erro: `O intervalo se sobrepõe a ${conflito.inicio.slice(0, 5)}–${conflito.fim.slice(0, 5)} no mesmo dia.` }
  }

  const { error } = await adm
    .from("horarios_atendimento")
    .insert(dias.map((dia_semana) => ({ empresa_id: sessao.empresaId, dia_semana, inicio, fim })))
  if (error) return { erro: mensagemErro(error) }
  refresh()
  return { ok: "Horário adicionado." }
}

export async function removerIntervalo(id: number): Promise<ResultadoAcao> {
  const { adm } = await contextoAdmin()
  const { error } = await adm.from("horarios_atendimento").delete().eq("id", id)
  if (error) return { erro: mensagemErro(error) }
  refresh()
  return { ok: "Horário removido." }
}

const esquemaFeriado = z.object({
  data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Informe a data."),
  descricao: z.string().trim().min(1, "Informe a descrição.").max(80, "Use até 80 caracteres."),
})

export async function adicionarFeriado(dados: z.input<typeof esquemaFeriado>): Promise<ResultadoAcao> {
  const { sessao, adm } = await contextoAdmin()
  const valido = esquemaFeriado.safeParse(dados)
  if (!valido.success) return { erro: primeiroErro(valido.error) }

  const { error } = await adm.from("feriados").insert({ ...valido.data, empresa_id: sessao.empresaId })
  if (error) {
    return { erro: error.code === "23505" ? "Já existe um feriado nesta data." : mensagemErro(error) }
  }
  refresh()
  return { ok: "Feriado adicionado." }
}

export async function removerFeriado(id: number): Promise<ResultadoAcao> {
  const { adm } = await contextoAdmin()
  const { error } = await adm.from("feriados").delete().eq("id", id)
  if (error) return { erro: mensagemErro(error) }
  refresh()
  return { ok: "Feriado removido." }
}

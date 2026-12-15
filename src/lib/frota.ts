import { formatInTimeZone, fromZonedTime } from "date-fns-tz"

import { FUSO_PADRAO } from "@/lib/sla"

export const BUCKET_FROTA = "frota"

export type TipoVistoria = "inicial" | "viagem"
export type SituacaoItem = "regular" | "alterado"

export type ItemChecklist = { codigo: string; nome: string }

/** "sim" | "nao" | "" nos selects de Sim/Não. */
export type SimNao = "" | "sim" | "nao"

export const OPCOES_SIM_NAO = [
  { valor: "sim", rotulo: "Sim" },
  { valor: "nao", rotulo: "Não" },
]

export function simNaoParaBool(v: SimNao): boolean | null {
  return v === "" ? null : v === "sim"
}

export function boolParaSimNao(v: boolean | null | undefined): SimNao {
  return v == null ? "" : v ? "sim" : "nao"
}

export function rotuloSimNao(v: boolean | null | undefined) {
  return v == null ? "—" : v ? "Sim" : "Não"
}

/** Valor de <input type="datetime-local"> (no fuso da empresa) a partir de um timestamp. */
export function paraCampoDataHora(data: string | Date | null | undefined, fuso = FUSO_PADRAO) {
  if (!data) return ""
  return formatInTimeZone(data, fuso, "yyyy-MM-dd'T'HH:mm")
}

/** Timestamp ISO a partir do valor de <input type="datetime-local"> no fuso da empresa. */
export function deCampoDataHora(valor: string, fuso = FUSO_PADRAO) {
  if (!valor) return null
  return fromZonedTime(valor, fuso).toISOString()
}

/** Distância percorrida, quando os dois odômetros existem. */
export function kmRodados(inicial: number | null | undefined, final: number | null | undefined) {
  if (inicial == null || final == null) return null
  return final - inicial
}

export function formatarKm(km: number | null | undefined) {
  if (km == null) return "—"
  return `${km.toLocaleString("pt-BR")} km`
}

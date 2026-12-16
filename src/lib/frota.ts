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

// ---------------------------------------------------------------------
// Domínios de veículo, manutenção e multa (espelham as tabelas de domínio
// criadas na migration; o banco é quem valida de fato, via FK).
// ---------------------------------------------------------------------
export const OPCOES_TIPO_VEICULO = [
  { valor: "carro", rotulo: "Carro" },
  { valor: "moto", rotulo: "Moto" },
  { valor: "outro", rotulo: "Outro" },
]

export const OPCOES_STATUS_VEICULO = [
  { valor: "disponivel", rotulo: "Disponível" },
  { valor: "em_uso", rotulo: "Em uso" },
  { valor: "aguardando_conferencia", rotulo: "Aguardando conferência" },
  { valor: "manutencao", rotulo: "Em manutenção" },
  { valor: "sinistro", rotulo: "Sinistro" },
  { valor: "inativo", rotulo: "Inativo" },
]

export const OPCOES_TIPO_MANUTENCAO = [
  { valor: "preventiva", rotulo: "Preventiva" },
  { valor: "corretiva", rotulo: "Corretiva" },
  { valor: "revisao", rotulo: "Revisão" },
  { valor: "troca_oleo", rotulo: "Troca de óleo" },
  { valor: "pneus", rotulo: "Pneus" },
  { valor: "outro", rotulo: "Outro" },
]

export const OPCOES_SITUACAO_MULTA = [
  { valor: "pendente", rotulo: "Pendente" },
  { valor: "paga", rotulo: "Paga" },
  { valor: "em_recurso", rotulo: "Em recurso" },
  { valor: "cancelada", rotulo: "Cancelada" },
]

const rotuloDe = (opcoes: { valor: string; rotulo: string }[], valor: string | null | undefined) =>
  opcoes.find((o) => o.valor === valor)?.rotulo ?? "—"

export const rotuloTipoVeiculo = (v: string | null | undefined) => rotuloDe(OPCOES_TIPO_VEICULO, v)
export const rotuloStatusVeiculo = (v: string | null | undefined) => rotuloDe(OPCOES_STATUS_VEICULO, v)
export const rotuloTipoManutencao = (v: string | null | undefined) => rotuloDe(OPCOES_TIPO_MANUTENCAO, v)
export const rotuloSituacaoMulta = (v: string | null | undefined) => rotuloDe(OPCOES_SITUACAO_MULTA, v)

type VarianteBadge = "sucesso" | "alerta" | "perigo" | "terciaria" | "neutra" | "outline"

/** Cor do selo de status do veículo. */
export function varianteStatusVeiculo(status: string | null | undefined): VarianteBadge {
  switch (status) {
    case "disponivel": return "sucesso"
    case "em_uso": return "terciaria"
    case "aguardando_conferencia": return "alerta"
    case "manutencao": return "alerta"
    case "sinistro": return "perigo"
    default: return "neutra" // inativo e desconhecidos
  }
}

/** Cor do selo de situação da multa. */
export function varianteSituacaoMulta(situacao: string | null | undefined): VarianteBadge {
  switch (situacao) {
    case "paga": return "sucesso"
    case "pendente": return "alerta"
    case "em_recurso": return "terciaria"
    default: return "neutra" // cancelada
  }
}

export function formatarMoeda(v: number | null | undefined) {
  if (v == null) return "—"
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
}

/** Campo date puro (yyyy-mm-dd) para dd/mm/aaaa, sem conversão de fuso. */
export function formatarData(data: string | null | undefined) {
  if (!data) return "—"
  const [a, m, d] = data.slice(0, 10).split("-")
  return d && m && a ? `${d}/${m}/${a}` : "—"
}

/**
 * Formatação de prazos e datas para a interface. O CÁLCULO do SLA (horário
 * comercial, feriados, pausas, situação) fica no banco; aqui só se exibe.
 */
import { formatDistanceStrict } from "date-fns"
import { ptBR } from "date-fns/locale"
import { formatInTimeZone } from "date-fns-tz"

export const FUSO_PADRAO = "America/Sao_Paulo"

/** 90 -> "1 h 30 min"; 45 -> "45 min"; 480 -> "8 h". */
export function formatarDuracao(minutos: number | null | undefined) {
  if (minutos == null) return "—"
  const total = Math.round(minutos)
  if (total < 60) return `${total} min`
  const h = Math.floor(total / 60)
  const m = total % 60
  return m ? `${h} h ${m} min` : `${h} h`
}

/** Minutos -> horas para os campos de prazo (aceita fração: 1,5 h). */
export function minutosParaHoras(minutos: number) {
  return Math.round((minutos / 60) * 100) / 100
}

export function horasParaMinutos(horas: number) {
  return Math.round(horas * 60)
}

/** Data/hora no fuso da empresa: "12/10/2026 14:30". */
export function formatarDataHora(data: string | Date | null | undefined, fuso = FUSO_PADRAO) {
  if (!data) return "—"
  return formatInTimeZone(data, fuso, "dd/MM/yyyy HH:mm", { locale: ptBR })
}

export function formatarData(data: string | Date | null | undefined, fuso = FUSO_PADRAO) {
  if (!data) return "—"
  return formatInTimeZone(data, fuso, "dd/MM/yyyy", { locale: ptBR })
}

/** Data pura (coluna date, sem fuso): "2026-12-25" -> "25/12/2026". */
export function formatarDataSimples(data: string) {
  const [a, m, d] = data.split("-")
  return `${d}/${m}/${a}`
}

/**
 * Tempo até (ou desde) o vencimento: "vence em 2 h", "venceu há 35 min".
 * `agora` é passado por quem chama para manter render determinístico.
 */
export function formatarVencimento(vence: string | null | undefined, agora: Date) {
  if (!vence) return "—"
  const alvo = new Date(vence)
  const distancia = formatDistanceStrict(alvo, agora, { locale: ptBR })
  return alvo.getTime() >= agora.getTime() ? `vence em ${distancia}` : `venceu há ${distancia}`
}

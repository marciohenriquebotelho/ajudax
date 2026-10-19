import "server-only"

import { addDays, format, parseISO, subDays } from "date-fns"
import { formatInTimeZone, fromZonedTime } from "date-fns-tz"

import type { schemas } from "@/lib/supabase/schemas"

type Atd = ReturnType<typeof schemas>["atd"]

export type FiltrosRelatorio = {
  de: string // yyyy-MM-dd (no fuso da empresa)
  ate: string // inclusivo
  setor: number | null
  cliente: number | null
  produto: number | null
  categoria: number | null
  responsavel: number | null
}

const DATA = /^\d{4}-\d{2}-\d{2}$/

function id(v: string | string[] | undefined) {
  return typeof v === "string" && /^\d+$/.test(v) ? Number(v) : null
}

/** Lê os filtros da URL; padrão = últimos 30 dias. */
export function lerFiltros(params: Record<string, string | string[] | undefined>, fuso: string): FiltrosRelatorio {
  const hoje = formatInTimeZone(new Date(), fuso, "yyyy-MM-dd")
  let de = typeof params.de === "string" && DATA.test(params.de) ? params.de : format(subDays(parseISO(hoje), 29), "yyyy-MM-dd")
  let ate = typeof params.ate === "string" && DATA.test(params.ate) ? params.ate : hoje
  if (de > ate) [de, ate] = [ate, de]
  return {
    de,
    ate,
    setor: id(params.setor),
    cliente: id(params.cliente),
    produto: id(params.produto),
    categoria: id(params.categoria),
    responsavel: id(params.responsavel),
  }
}

/** Intervalo [início, fim) em UTC a partir das datas no fuso da empresa. */
function intervalo(f: FiltrosRelatorio, fuso: string) {
  return {
    inicio: fromZonedTime(`${f.de}T00:00:00`, fuso).toISOString(),
    fim: fromZonedTime(`${format(addDays(parseISO(f.ate), 1), "yyyy-MM-dd")}T00:00:00`, fuso).toISOString(),
  }
}

export async function carregarIndicadores(atd: Atd, f: FiltrosRelatorio, fuso: string) {
  const { inicio, fim } = intervalo(f, fuso)
  return atd
    .rpc("relatorio_indicadores", {
      p_inicio: inicio,
      p_fim: fim,
      p_setor: f.setor ?? undefined,
      p_cliente: f.cliente ?? undefined,
      p_produto: f.produto ?? undefined,
      p_categoria: f.categoria ?? undefined,
      p_responsavel: f.responsavel ?? undefined,
    })
    .maybeSingle()
}

export async function carregarPorAtendente(atd: Atd, f: FiltrosRelatorio, fuso: string) {
  const { inicio, fim } = intervalo(f, fuso)
  const r = await atd.rpc("relatorio_por_atendente", { p_inicio: inicio, p_fim: fim, p_setor: f.setor ?? undefined })
  // O filtro de atendente também vale para esta tabela (filtro de interface)
  if (r.data && f.responsavel) r.data = r.data.filter((l) => l.atendente_id === f.responsavel)
  return r
}

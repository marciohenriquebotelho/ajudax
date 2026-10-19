import { NextResponse, type NextRequest } from "next/server"

import { obterSessao } from "@/lib/sessao"
import { formatarDuracao } from "@/lib/sla"
import { schemas } from "@/lib/supabase/schemas"
import { criarClienteServidor } from "@/lib/supabase/server"
import { obterFuso } from "@/lib/contexto"
import { carregarIndicadores, carregarPorAtendente, lerFiltros } from "../dados"

/** Célula CSV (separador ";" e vírgula decimal: abre direto no Excel em pt-BR). */
function celula(v: unknown) {
  if (v == null) return ""
  const s = typeof v === "number" ? String(v).replace(".", ",") : String(v)
  return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

function csv(linhas: unknown[][]) {
  return "﻿" + linhas.map((l) => l.map(celula).join(";")).join("\r\n")
}

export async function GET(request: NextRequest) {
  const sessao = await obterSessao()
  if (!sessao || sessao === "sem_acesso" || sessao.tipo !== "interno" || !["supervisor", "administrador"].includes(sessao.perfil)) {
    return new NextResponse("Acesso restrito a supervisor e administrador", { status: 403 })
  }

  const supabase = await criarClienteServidor()
  const { atd } = schemas(supabase)
  const fuso = await obterFuso()
  const params = Object.fromEntries(request.nextUrl.searchParams)
  const filtros = lerFiltros(params, fuso)
  const tipo = params.tipo === "atendentes" ? "atendentes" : "indicadores"

  let conteudo: string
  if (tipo === "indicadores") {
    const { data, error } = await carregarIndicadores(atd, filtros, fuso)
    if (error || !data) return new NextResponse(error?.message ?? "Sem dados", { status: 400 })
    conteudo = csv([
      ["Indicador", "Valor"],
      ["Período", `${filtros.de} a ${filtros.ate}`],
      ["Chamados abertos", data.abertos],
      ["Concluídos", data.concluidos],
      ["Cancelados", data.cancelados],
      ["% 1ª resposta no prazo", data.pct_primeira_resposta_no_prazo],
      ["% 1ª resposta violada", data.pct_primeira_resposta_no_prazo == null ? null : 100 - data.pct_primeira_resposta_no_prazo],
      ["% resolução no prazo", data.pct_resolucao_no_prazo],
      ["% resolução violada", data.pct_resolucao_no_prazo == null ? null : 100 - data.pct_resolucao_no_prazo],
      ["Tempo médio de 1ª resposta (min)", data.media_primeira_resposta_min],
      ["Tempo médio de 1ª resposta", formatarDuracao(data.media_primeira_resposta_min)],
      ["Tempo médio de resolução (min)", data.media_resolucao_min],
      ["Tempo médio de resolução", formatarDuracao(data.media_resolucao_min)],
      ["CSAT médio (1 a 5)", data.csat_medio],
      ["% avaliações respondidas", data.taxa_avaliacao],
      ["Reaberturas", data.reaberturas],
      ["Reclassificações que aumentaram o prazo", data.reclassificacoes_prazo_maior],
    ])
  } else {
    const { data, error } = await carregarPorAtendente(atd, filtros, fuso)
    if (error) return new NextResponse(error.message, { status: 400 })
    conteudo = csv([
      [
        "Atendente",
        "Atendidos",
        "Concluídos",
        "SLA 1ª resposta violado",
        "SLA resolução violado",
        "Reaberturas",
        "Transferências",
        "Reclassificações que aumentaram o prazo",
        "CSAT médio",
        "Avaliações",
      ],
      ...(data ?? []).map((l) => [
        l.atendente,
        l.atendidos,
        l.concluidos,
        l.sla_primeira_resposta_violado,
        l.sla_resolucao_violado,
        l.reaberturas,
        l.transferencias,
        l.reclassificacoes_prazo_maior,
        l.csat_medio,
        l.avaliacoes,
      ]),
    ])
  }

  return new NextResponse(conteudo, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="ajudax-${tipo}-${filtros.de}-a-${filtros.ate}.csv"`,
      "Cache-Control": "no-store",
    },
  })
}

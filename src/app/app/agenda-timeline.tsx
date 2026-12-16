"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { AlertTriangle, CalendarDays, ChevronLeft, ChevronRight, Clock } from "lucide-react"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { cn } from "@/lib/utils"

/** Um prazo de SLA caindo num dia (data no fuso da empresa, "aaaa-mm-dd"). */
export type PrazoDia = {
  id: number
  numero: string
  assunto: string
  cliente: string
  responsavel: string | null
  data: string
  hora: string
  vencido: boolean
  proximo: boolean
}

/** Uma movimentação do histórico num dia (data no fuso da empresa). */
export type EventoDia = {
  id: number
  numero: string | null
  assunto: string | null
  tipo: string
  autor: string
  motivo: string | null
  data: string
  hora: string
}

const DIAS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"]
const MESES = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
]

function ymd(ano: number, mes: number, dia: number) {
  return `${ano}-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`
}

export function AgendaTimeline({
  hoje,
  prazos,
  eventos,
}: {
  hoje: string
  prazos: PrazoDia[]
  eventos: EventoDia[]
}) {
  const [ano, mesIdx] = hoje.split("-").map(Number) // mesIdx: 1-12
  const [visivel, setVisivel] = useState({ ano, mes: mesIdx })
  const [selecionada, setSelecionada] = useState(hoje)

  // Prazos agrupados por dia: total e se há algum vencido.
  const porDia = useMemo(() => {
    const m = new Map<string, { total: number; vencido: boolean }>()
    for (const p of prazos) {
      const atual = m.get(p.data) ?? { total: 0, vencido: false }
      atual.total += 1
      atual.vencido = atual.vencido || p.vencido
      m.set(p.data, atual)
    }
    return m
  }, [prazos])

  const prazosDoDia = useMemo(
    () => prazos.filter((p) => p.data === selecionada).sort((a, b) => a.hora.localeCompare(b.hora)),
    [prazos, selecionada]
  )
  const eventosDoDia = useMemo(
    () => eventos.filter((e) => e.data === selecionada).sort((a, b) => b.hora.localeCompare(a.hora)),
    [eventos, selecionada]
  )

  // Grade do mês: offset inicial + dias do mês.
  const grade = useMemo(() => {
    const primeiro = new Date(Date.UTC(visivel.ano, visivel.mes - 1, 1))
    const offset = primeiro.getUTCDay()
    const total = new Date(Date.UTC(visivel.ano, visivel.mes, 0)).getUTCDate()
    const celulas: (string | null)[] = Array.from({ length: offset }, () => null)
    for (let d = 1; d <= total; d++) celulas.push(ymd(visivel.ano, visivel.mes, d))
    while (celulas.length % 7 !== 0) celulas.push(null)
    return celulas
  }, [visivel])

  const mudarMes = (passo: number) => {
    setVisivel((v) => {
      const m = v.mes + passo
      if (m < 1) return { ano: v.ano - 1, mes: 12 }
      if (m > 12) return { ano: v.ano + 1, mes: 1 }
      return { ano: v.ano, mes: m }
    })
  }

  const rotuloData = (() => {
    const [a, m, d] = selecionada.split("-").map(Number)
    return `${d} de ${MESES[m - 1]}${a !== ano ? ` de ${a}` : ""}`
  })()

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,320px)_minmax(0,1fr)]">
      {/* Calendário */}
      <Card className="gap-0 py-0">
        <CardHeader className="flex flex-row items-center gap-2 border-b px-4 py-3">
          <CardTitle className="text-sm">
            {MESES[visivel.mes - 1]} {visivel.ano}
          </CardTitle>
          <div className="ml-auto flex items-center gap-1">
            <button
              type="button"
              onClick={() => mudarMes(-1)}
              aria-label="Mês anterior"
              className="flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <ChevronLeft className="size-4" />
            </button>
            <button
              type="button"
              onClick={() => mudarMes(1)}
              aria-label="Próximo mês"
              className="flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <ChevronRight className="size-4" />
            </button>
          </div>
        </CardHeader>
        <CardContent className="p-3">
          <div className="grid grid-cols-7 gap-1">
            {DIAS.map((d) => (
              <div key={d} className="py-1 text-center text-[10px] font-bold tracking-wide text-muted-foreground uppercase">
                {d}
              </div>
            ))}
            {grade.map((dia, i) => {
              if (!dia) return <div key={`v${i}`} />
              const info = porDia.get(dia)
              const ehHoje = dia === hoje
              const ehSel = dia === selecionada
              const n = Number(dia.split("-")[2])
              return (
                <button
                  key={dia}
                  type="button"
                  onClick={() => setSelecionada(dia)}
                  aria-label={`Dia ${n}${info ? `, ${info.total} ${info.total === 1 ? "prazo" : "prazos"}` : ""}`}
                  aria-pressed={ehSel}
                  className={cn(
                    "relative flex aspect-square flex-col items-center justify-center rounded-md text-sm tabular-nums transition-colors",
                    "hover:bg-muted",
                    ehSel && "bg-primary text-primary-foreground hover:bg-primary",
                    !ehSel && ehHoje && "font-bold text-primary ring-1 ring-primary/40",
                    !ehSel && !ehHoje && "text-foreground"
                  )}
                >
                  {n}
                  {info && (
                    <span
                      className={cn(
                        "mt-0.5 h-1.5 w-1.5 rounded-full",
                        ehSel ? "bg-primary-foreground" : info.vencido ? "bg-perigo" : "bg-alerta"
                      )}
                      aria-hidden
                    />
                  )}
                </button>
              )
            })}
          </div>
        </CardContent>
      </Card>

      {/* Timeline do dia */}
      <Card className="gap-0 py-0">
        <CardHeader className="flex flex-row flex-wrap items-center gap-x-2 gap-y-1 border-b px-4 py-3">
          <CardTitle className="text-sm">Atividades do dia</CardTitle>
          <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-semibold capitalize">{rotuloData}</span>
        </CardHeader>
        <CardContent className="space-y-5 p-4">
          <Grupo titulo="Movimentações" vazio="Nenhuma movimentação neste dia">
            {eventosDoDia.map((e) => (
              <li key={`e${e.id}`} className="flex gap-3">
                <Hora valor={e.hora} />
                <span className="mt-1.5 size-2 shrink-0 rounded-full bg-terciaria" aria-hidden />
                <div className="min-w-0 flex-1 text-sm">
                  <p className="truncate">
                    <span className="font-semibold">{e.tipo}</span>
                    {e.numero && (
                      <Link href={`/app/chamados/${e.numero}`} className="ml-1.5 font-mono text-xs text-primary hover:underline">
                        #{e.numero}
                      </Link>
                    )}
                  </p>
                  {e.assunto && <p className="truncate text-xs text-muted-foreground">{e.assunto}</p>}
                  <p className="text-xs text-muted-foreground">
                    {e.autor}
                    {e.motivo && <span className="italic"> · “{e.motivo}”</span>}
                  </p>
                </div>
              </li>
            ))}
          </Grupo>

          <Grupo titulo="Prazos previstos" vazio="Nenhum prazo de SLA neste dia">
            {prazosDoDia.map((p) => (
              <li key={`p${p.id}`} className="flex gap-3">
                <Hora valor={p.hora} />
                <span
                  className={cn("mt-1.5 size-2 shrink-0 rounded-full", p.vencido ? "bg-perigo" : p.proximo ? "bg-alerta" : "bg-primary")}
                  aria-hidden
                />
                <div className="min-w-0 flex-1 text-sm">
                  <p className="truncate">
                    <Link href={`/app/chamados/${p.numero}`} className="font-semibold text-foreground hover:text-primary hover:underline">
                      #{p.numero}
                    </Link>
                    <span className="ml-1.5 text-muted-foreground">{p.assunto}</span>
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {p.cliente}
                    {p.responsavel && ` · ${p.responsavel}`}
                    {p.vencido && (
                      <span className="ml-1.5 inline-flex items-center gap-0.5 font-semibold text-perigo">
                        <AlertTriangle className="size-3" /> vencido
                      </span>
                    )}
                  </p>
                </div>
              </li>
            ))}
          </Grupo>
        </CardContent>
      </Card>
    </div>
  )
}

function Grupo({ titulo, vazio, children }: { titulo: string; vazio: string; children: React.ReactNode }) {
  const itens = Array.isArray(children) ? children : [children]
  const vazioDeFato = itens.flat().filter(Boolean).length === 0
  return (
    <div className="space-y-2">
      <p className="flex items-center gap-1.5 text-xs font-bold tracking-wide text-muted-foreground uppercase">
        <CalendarDays className="size-3.5" />
        {titulo}
      </p>
      {vazioDeFato ? (
        <p className="py-2 text-sm text-muted-foreground">{vazio}</p>
      ) : (
        <ul className="space-y-3">{children}</ul>
      )}
    </div>
  )
}

function Hora({ valor }: { valor: string }) {
  return (
    <span className="flex w-11 shrink-0 items-center gap-1 pt-0.5 text-xs font-medium tabular-nums text-muted-foreground">
      <Clock className="size-3" />
      {valor}
    </span>
  )
}

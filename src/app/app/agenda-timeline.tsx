"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  AlertTriangle,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Circle,
  MessageSquare,
  Plus,
  RefreshCw,
  Star,
  StickyNote,
  Timer,
  UserCog,
} from "lucide-react"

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
  tipoCodigo: string
  autor: string
  motivo: string | null
  data: string
  hora: string
}

const DIAS = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"]
const MESES = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
]

const FILTROS = [
  { id: "todos", rotulo: "Tudo" },
  { id: "mov", rotulo: "Movimentações" },
  { id: "prazo", rotulo: "Prazos" },
] as const
type Filtro = (typeof FILTROS)[number]["id"]

/** Classes literais por cor (Tailwind não gera a partir de string dinâmica). */
const COR: Record<string, string> = {
  terciaria: "bg-terciaria-suave text-terciaria",
  perigo: "bg-perigo-suave text-perigo",
  alerta: "bg-alerta-suave text-alerta",
  primary: "bg-primary/10 text-primary",
}

function ymd(ano: number, mes: number, dia: number) {
  return `${ano}-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`
}

/** Número da semana ISO-8601 de uma data. */
function semanaISO(iso: string) {
  const [a, m, d] = iso.split("-").map(Number)
  const dt = new Date(Date.UTC(a, m - 1, d))
  const dow = (dt.getUTCDay() + 6) % 7 // seg = 0
  dt.setUTCDate(dt.getUTCDate() - dow + 3) // quinta da semana
  const primeiraQuinta = new Date(Date.UTC(dt.getUTCFullYear(), 0, 4))
  return 1 + Math.round((dt.getTime() - primeiraQuinta.getTime()) / (7 * 86400000))
}

/** Ícone de cada tipo de movimentação. */
function iconeEvento(codigo: string) {
  if (codigo === "criado" || codigo === "reaberto") return Plus
  if (codigo.endsWith("_alterado") || codigo.endsWith("_alterada")) return RefreshCw
  if (codigo === "responsavel_adicionado" || codigo === "responsavel_removido") return UserCog
  if (codigo === "mensagem_publica" || codigo === "primeira_resposta") return MessageSquare
  if (codigo === "nota_interna") return StickyNote
  if (codigo === "sla_vencido" || codigo === "cancelado") return AlertTriangle
  if (codigo === "avaliado") return Star
  return Circle
}

export function AgendaTimeline({
  hoje,
  agora,
  prazos,
  eventos,
}: {
  hoje: string
  agora: string
  prazos: PrazoDia[]
  eventos: EventoDia[]
}) {
  const router = useRouter()
  const [ano, mesIdx] = hoje.split("-").map(Number)
  const [visivel, setVisivel] = useState({ ano, mes: mesIdx })
  const [selecionada, setSelecionada] = useState(hoje)
  const [filtro, setFiltro] = useState<Filtro>("todos")
  const [menu, setMenu] = useState(false)

  const porDia = useMemo(() => {
    const m = new Map<string, { total: number; vencido: boolean }>()
    for (const p of prazos) {
      const a = m.get(p.data) ?? { total: 0, vencido: false }
      a.total += 1
      a.vencido = a.vencido || p.vencido
      m.set(p.data, a)
    }
    return m
  }, [prazos])

  // Semanas do mês visível (segunda a domingo).
  const semanas = useMemo(() => {
    const primeiro = new Date(Date.UTC(visivel.ano, visivel.mes - 1, 1))
    const offset = (primeiro.getUTCDay() + 6) % 7
    const total = new Date(Date.UTC(visivel.ano, visivel.mes, 0)).getUTCDate()
    const celulas: (string | null)[] = Array.from({ length: offset }, () => null)
    for (let d = 1; d <= total; d++) celulas.push(ymd(visivel.ano, visivel.mes, d))
    while (celulas.length % 7 !== 0) celulas.push(null)
    const linhas: (string | null)[][] = []
    for (let i = 0; i < celulas.length; i += 7) linhas.push(celulas.slice(i, i + 7))
    return linhas
  }, [visivel])

  // Itens do dia selecionado, unificados e ordenados por hora.
  const itens = useMemo(() => {
    type Item = {
      chave: string
      hora: string
      kind: "mov" | "prazo"
      titulo: string
      sub: string | null
      detalhe: string | null
      numero: string | null
      cor: string
      Icon: typeof Circle
    }
    const lista: Item[] = []
    if (filtro !== "prazo") {
      for (const e of eventos) {
        if (e.data !== selecionada) continue
        lista.push({
          chave: `e${e.id}`,
          hora: e.hora,
          kind: "mov",
          titulo: e.tipo,
          sub: e.assunto,
          detalhe: e.motivo ? `${e.autor} · “${e.motivo}”` : e.autor,
          numero: e.numero,
          cor: "terciaria",
          Icon: iconeEvento(e.tipoCodigo),
        })
      }
    }
    if (filtro !== "mov") {
      for (const p of prazos) {
        if (p.data !== selecionada) continue
        lista.push({
          chave: `p${p.id}`,
          hora: p.hora,
          kind: "prazo",
          titulo: `Prazo · #${p.numero}`,
          sub: p.assunto,
          detalhe: p.responsavel ? `${p.cliente} · ${p.responsavel}` : p.cliente,
          numero: p.numero,
          cor: p.vencido ? "perigo" : p.proximo ? "alerta" : "primary",
          Icon: p.vencido ? AlertTriangle : Timer,
        })
      }
    }
    return lista.sort((a, b) => a.hora.localeCompare(b.hora))
  }, [eventos, prazos, selecionada, filtro])

  const mudarMes = (passo: number) =>
    setVisivel((v) => {
      const m = v.mes + passo
      if (m < 1) return { ano: v.ano - 1, mes: 12 }
      if (m > 12) return { ano: v.ano + 1, mes: 1 }
      return { ano: v.ano, mes: m }
    })

  const [sa, sm, sd] = selecionada.split("-").map(Number)
  const rotuloData = `${sd} de ${MESES[sm - 1]}${sa !== ano ? ` de ${sa}` : ""}`
  const mostrarAgora = selecionada === hoje
  const rotuloFiltro = FILTROS.find((f) => f.id === filtro)?.rotulo ?? "Tudo"

  return (
    <div className="space-y-4">
      {/* Calendário */}
      <Card className="gap-0 py-0">
        <CardHeader className="flex flex-row items-center justify-between border-b px-4 py-3">
          <button
            type="button"
            onClick={() => mudarMes(-1)}
            aria-label="Mês anterior"
            className="flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <ChevronLeft className="size-4" />
          </button>
          <span className="rounded-full bg-primary/10 px-3 py-1 text-sm font-semibold text-primary">
            {MESES[visivel.mes - 1]} {visivel.ano}
          </span>
          <button
            type="button"
            onClick={() => mudarMes(1)}
            aria-label="Próximo mês"
            className="flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <ChevronRight className="size-4" />
          </button>
        </CardHeader>
        <CardContent className="p-3">
          <div className="grid grid-cols-[repeat(7,minmax(0,1fr))_auto] gap-1">
            {DIAS.map((d) => (
              <div key={d} className="py-1 text-center text-[10px] font-bold tracking-wide text-muted-foreground uppercase">
                {d}
              </div>
            ))}
            <div />
            {semanas.map((linha) => {
              const refDia = linha.find((c): c is string => c !== null)!
              return (
                <Semana key={refDia} linha={linha}>
                  {linha.map((dia, i) => {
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
                          "relative mx-auto flex size-8 flex-col items-center justify-center rounded-full text-sm tabular-nums transition-colors",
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
                              "absolute bottom-0.5 h-1 w-1 rounded-full",
                              ehSel ? "bg-primary-foreground" : info.vencido ? "bg-perigo" : "bg-alerta"
                            )}
                            aria-hidden
                          />
                        )}
                      </button>
                    )
                  })}
                  <div className="flex items-center justify-center pl-1 text-[10px] font-medium tabular-nums text-muted-foreground/70">
                    W{semanaISO(refDia)}
                  </div>
                </Semana>
              )
            })}
          </div>
        </CardContent>
      </Card>

      {/* Timeline do dia */}
      <Card className="gap-0 py-0">
        <CardHeader className="gap-3 border-b px-4 py-3">
          <CardTitle className="text-base font-bold capitalize">{rotuloData}</CardTitle>
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold tracking-wide text-muted-foreground uppercase">Linha do tempo</span>
            <div className="relative">
              <button
                type="button"
                onClick={() => setMenu((v) => !v)}
                className="flex items-center gap-1 rounded-full bg-muted px-3 py-1 text-xs font-semibold text-foreground transition-colors hover:bg-border"
              >
                {rotuloFiltro}
                <ChevronDown className="size-3.5" />
              </button>
              {menu && (
                <>
                  <button className="fixed inset-0 z-10 cursor-default" aria-hidden onClick={() => setMenu(false)} />
                  <ul className="absolute right-0 z-20 mt-1 w-40 overflow-hidden rounded-lg border bg-card py-1 shadow-md">
                    {FILTROS.map((f) => (
                      <li key={f.id}>
                        <button
                          type="button"
                          onClick={() => {
                            setFiltro(f.id)
                            setMenu(false)
                          }}
                          className={cn(
                            "flex w-full items-center px-3 py-1.5 text-left text-xs transition-colors hover:bg-muted",
                            filtro === f.id ? "font-semibold text-primary" : "text-foreground"
                          )}
                        >
                          {f.rotulo}
                        </button>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-4">
          {itens.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">Nenhuma atividade neste dia</p>
          ) : (
            <ul className="space-y-1">
              {itens.map((it, i) => {
                const marcador = mostrarAgora && agora.localeCompare(it.hora) < 0 && (i === 0 || agora.localeCompare(itens[i - 1].hora) >= 0)
                const conteudo = (
                  <>
                    <time className="w-11 shrink-0 pt-1 text-xs font-medium tabular-nums text-muted-foreground">{it.hora}</time>
                    <div className="flex flex-col items-center self-stretch">
                      <span className={cn("flex size-7 shrink-0 items-center justify-center rounded-full", COR[it.cor])}>
                        <it.Icon className="size-3.5" />
                      </span>
                      {i < itens.length - 1 && <span className="w-px flex-1 bg-border" aria-hidden />}
                    </div>
                    <div className="min-w-0 flex-1 pb-3">
                      <p className="truncate text-sm font-semibold text-foreground">{it.titulo}</p>
                      {it.sub && <p className="truncate text-xs text-muted-foreground">{it.sub}</p>}
                      {it.detalhe && <p className="truncate text-xs text-muted-foreground/80">{it.detalhe}</p>}
                    </div>
                  </>
                )
                return (
                  <li key={it.chave}>
                    {marcador && (
                      <div className="flex items-center gap-2 py-1" aria-hidden>
                        <span className="w-11 shrink-0 text-right text-[10px] font-bold text-perigo">{agora}</span>
                        <span className="h-px flex-1 border-t border-dashed border-perigo/60" />
                      </div>
                    )}
                    {it.numero ? (
                      <Link href={`/app/chamados/${it.numero}`} className="flex gap-3 rounded-lg transition-colors hover:bg-muted/50">
                        {conteudo}
                      </Link>
                    ) : (
                      <div className="flex gap-3">{conteudo}</div>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      <button
        type="button"
        onClick={() => router.push("/app/chamados?sla=vencido,proximo")}
        className="flex w-full items-center justify-center rounded-xl bg-invertida py-3 text-sm font-semibold text-invertida-foreground transition-opacity hover:opacity-90"
      >
        Ver todos os detalhes
      </button>
    </div>
  )
}

function Semana({ linha, children }: { linha: (string | null)[]; children: React.ReactNode }) {
  void linha
  return <>{children}</>
}

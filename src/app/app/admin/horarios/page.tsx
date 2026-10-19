import type { Metadata } from "next"
import { Suspense } from "react"
import { CalendarX2 } from "lucide-react"

import { CabecalhoPagina } from "@/components/cabecalho-pagina"
import { EstadoVazio } from "@/components/estado-vazio"
import { CarregandoTabela, ErroCarregar } from "@/components/tabela-estados"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { contextoAdmin } from "@/lib/contexto"
import { formatarDataSimples } from "@/lib/sla"
import { DIAS_SEMANA, NovoFeriado, NovoIntervalo, RemoverFeriado, RemoverIntervalo } from "./dialogos"

export const metadata: Metadata = { title: "Horário e feriados" }

export default function Horarios() {
  return (
    <>
      <CabecalhoPagina
        titulo="Horário e feriados"
        descricao="Expediente usado no SLA das políticas de horário comercial."
        acoes={
          <>
            <NovoFeriado />
            <NovoIntervalo />
          </>
        }
      />
      <Suspense fallback={<CarregandoTabela />}>
        <ConteudoHorarios />
      </Suspense>
    </>
  )
}

const hhmm = (t: string) => t.slice(0, 5)

async function ConteudoHorarios() {
  const { adm } = await contextoAdmin()
  const inicioDoAno = `${new Date().getFullYear()}-01-01`
  const [horarios, feriados] = await Promise.all([
    adm.from("horarios_atendimento").select("id, dia_semana, inicio, fim").order("dia_semana").order("inicio"),
    adm.from("feriados").select("id, data, descricao").gte("data", inicioDoAno).order("data"),
  ])
  if (horarios.error || feriados.error) return <ErroCarregar oQue="o horário de atendimento" />

  const hoje = new Date().toISOString().slice(0, 10)

  return (
    <div className="grid gap-5 lg:grid-cols-[3fr_2fr]">
      <Card>
        <CardHeader>
          <CardTitle>Horário semanal</CardTitle>
          <CardDescription>Dias sem horário não contam no SLA de horário comercial.</CardDescription>
        </CardHeader>
        <CardContent className="divide-y">
          {DIAS_SEMANA.map((nome, dia) => {
            const intervalos = horarios.data.filter((h) => h.dia_semana === dia)
            return (
              <div key={dia} className="flex flex-wrap items-center gap-3 py-2.5">
                <span className="w-20 text-sm font-semibold">{nome}</span>
                {intervalos.length === 0 ? (
                  <span className="text-sm text-muted-foreground">Sem expediente</span>
                ) : (
                  intervalos.map((h) => {
                    const rotulo = `${hhmm(h.inicio)}–${hhmm(h.fim)}`
                    return (
                      <Badge key={h.id} variant="outline" className="gap-1.5 py-1 pr-1.5 text-sm font-medium">
                        {rotulo}
                        <RemoverIntervalo id={h.id} rotulo={`${nome} ${rotulo}`} />
                      </Badge>
                    )
                  })
                )}
              </div>
            )
          })}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Feriados de {new Date().getFullYear()} em diante</CardTitle>
          <CardDescription>Datas sem expediente, além dos fins de semana.</CardDescription>
        </CardHeader>
        <CardContent>
          {feriados.data.length === 0 ? (
            <EstadoVazio icone={CalendarX2} titulo="Nenhum feriado cadastrado" className="py-8" />
          ) : (
            <ul className="divide-y">
              {feriados.data.map((f) => (
                <li key={f.id} className={`flex items-center gap-3 py-2 ${f.data < hoje ? "opacity-60" : ""}`}>
                  <span className="w-24 font-mono text-sm tabular-nums">{formatarDataSimples(f.data)}</span>
                  <span className="flex-1 text-sm">{f.descricao}</span>
                  <RemoverFeriado id={f.id} rotulo={f.descricao} />
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

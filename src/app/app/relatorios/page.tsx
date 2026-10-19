import type { Metadata } from "next"
import { Suspense } from "react"
import { Download, Users } from "lucide-react"

import { CabecalhoPagina } from "@/components/cabecalho-pagina"
import { EstadoVazio } from "@/components/estado-vazio"
import { CarregandoTabela, ErroCarregar, MolduraTabela } from "@/components/tabela-estados"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { obterFuso } from "@/lib/contexto"
import { filhosPorSetor, SELECT_SETOR, setoresParaOpcoes } from "@/lib/setores"
import { exigirPerfil } from "@/lib/sessao"
import { formatarDataSimples, formatarDuracao } from "@/lib/sla"
import { schemas } from "@/lib/supabase/schemas"
import { criarClienteServidor } from "@/lib/supabase/server"
import { cn } from "@/lib/utils"
import { carregarIndicadores, carregarPorAtendente, lerFiltros } from "./dados"
import { FiltrosRelatorio } from "./filtros"

export const metadata: Metadata = { title: "Relatórios" }

export default function Relatorios({ searchParams }: PageProps<"/app/relatorios">) {
  return (
    <>
      <CabecalhoPagina
        titulo="Relatórios"
        descricao="Volume, SLA, tempos de resposta e satisfação por período, setor e atendente."
      />
      <Suspense fallback={<CarregandoTabela linhas={8} />}>
        <Conteudo searchParams={searchParams} />
      </Suspense>
    </>
  )
}

const pct = (v: number | null | undefined) => (v == null ? "—" : `${String(v).replace(".", ",")}%`)
const decimal = (v: number | null | undefined) => (v == null ? "—" : String(v).replace(".", ","))

async function Conteudo({ searchParams }: { searchParams: PageProps<"/app/relatorios">["searchParams"] }) {
  const sessao = await exigirPerfil("supervisor", "administrador")
  const params = await searchParams
  const supabase = await criarClienteServidor()
  const { adm, atd } = schemas(supabase)
  const fuso = await obterFuso()
  const filtros = lerFiltros(params, fuso)

  const [indicadores, porAtendente, setores, meusSetores, clientes, produtos, categorias, equipe] = await Promise.all([
    carregarIndicadores(atd, filtros, fuso),
    carregarPorAtendente(atd, filtros, fuso),
    adm.from("setores").select(SELECT_SETOR),
    adm.from("usuario_setores").select("setor_id").eq("usuario_id", sessao.usuarioId),
    adm.from("clientes").select("id, nome").order("nome"),
    adm.from("produtos").select("id, nome").order("nome"),
    atd.from("categorias").select("id, nome").order("ordem"),
    adm.from("usuarios_internos").select("id, nome").order("nome"),
  ])
  if (indicadores.error) return <ErroCarregar oQue="os relatórios" detalhe={indicadores.error.message} />

  // Supervisor: só os próprios setores no filtro (o RLS já limita os números)
  // Estar no setor principal inclui os subsetores
  const filhos = filhosPorSetor(setores.data ?? [])
  const permitidos = new Set((meusSetores.data ?? []).flatMap((s) => [s.setor_id, ...(filhos.get(s.setor_id) ?? [])]))
  const op = (l: { id: number; nome: string }[] | null) => (l ?? []).map((x) => ({ valor: String(x.id), rotulo: x.nome }))
  const opcoes = {
    setores: op(setoresParaOpcoes(setores.data ?? []).filter((s) => sessao.perfil === "administrador" || permitidos.has(s.id))),
    clientes: op(clientes.data),
    produtos: op(produtos.data),
    categorias: op(categorias.data),
    atendentes: op(equipe.data),
  }

  const d = indicadores.data
  const busca = new URLSearchParams(
    Object.entries(params).flatMap(([k, v]) => (typeof v === "string" ? [[k, v]] : []))
  )
  const linkCsv = (tipo: string) => {
    const q = new URLSearchParams(busca)
    q.set("tipo", tipo)
    q.set("de", filtros.de)
    q.set("ate", filtros.ate)
    return `/app/relatorios/csv?${q}`
  }

  const cartoes: { rotulo: string; valor: string; detalhe?: string; cor?: string }[] = [
    { rotulo: "Abertos", valor: String(d?.abertos ?? 0), cor: "text-primary" },
    { rotulo: "Concluídos", valor: String(d?.concluidos ?? 0), cor: "text-sucesso" },
    { rotulo: "Cancelados", valor: String(d?.cancelados ?? 0) },
    {
      rotulo: "1ª resposta no prazo",
      valor: pct(d?.pct_primeira_resposta_no_prazo),
      detalhe: d?.pct_primeira_resposta_no_prazo == null ? undefined : `${pct(Math.round((100 - d.pct_primeira_resposta_no_prazo) * 10) / 10)} violado`,
      cor: "text-sucesso",
    },
    {
      rotulo: "Resolução no prazo",
      valor: pct(d?.pct_resolucao_no_prazo),
      detalhe: d?.pct_resolucao_no_prazo == null ? undefined : `${pct(Math.round((100 - d.pct_resolucao_no_prazo) * 10) / 10)} violado`,
      cor: "text-sucesso",
    },
    { rotulo: "Tempo médio de 1ª resposta", valor: formatarDuracao(d?.media_primeira_resposta_min) },
    { rotulo: "Tempo médio de resolução", valor: formatarDuracao(d?.media_resolucao_min), detalhe: "sem tempo pausado" },
    { rotulo: "CSAT médio", valor: d?.csat_medio == null ? "—" : `${decimal(d.csat_medio)} / 5`, cor: "text-alerta" },
    { rotulo: "Avaliações respondidas", valor: pct(d?.taxa_avaliacao) },
    { rotulo: "Reaberturas", valor: String(d?.reaberturas ?? 0), cor: "text-terciaria" },
    { rotulo: "Reclassificações com prazo maior", valor: String(d?.reclassificacoes_prazo_maior ?? 0), cor: "text-perigo" },
  ]

  const linhas = porAtendente.data ?? []

  return (
    <div className="space-y-5">
      <FiltrosRelatorio de={filtros.de} ate={filtros.ate} opcoes={opcoes} />

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold tracking-wide text-muted-foreground uppercase">
            Indicadores · {formatarDataSimples(filtros.de)} a {formatarDataSimples(filtros.ate)}
          </h2>
          <Button asChild variant="outline" size="sm">
            <a href={linkCsv("indicadores")} download>
              <Download />
              Exportar CSV
            </a>
          </Button>
        </div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
          {cartoes.map((c) => (
            <Card key={c.rotulo} className="gap-1 px-4 py-4">
              <p className="text-[11px] font-bold tracking-wide text-muted-foreground uppercase">{c.rotulo}</p>
              <p className={cn("text-2xl font-extrabold tabular-nums", c.cor)}>{c.valor}</p>
              {c.detalhe && <p className="text-xs text-muted-foreground">{c.detalhe}</p>}
            </Card>
          ))}
        </div>
      </section>

      <Card className="gap-4">
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-sm tracking-wide uppercase">Por atendente</CardTitle>
          <Button asChild variant="outline" size="sm">
            <a href={linkCsv("atendentes")} download>
              <Download />
              Exportar CSV
            </a>
          </Button>
        </CardHeader>
        <CardContent>
          {porAtendente.error ? (
            <ErroCarregar oQue="o relatório por atendente" detalhe={porAtendente.error.message} />
          ) : linhas.length === 0 ? (
            <EstadoVazio icone={Users} titulo="Sem atendentes no filtro" className="py-8" />
          ) : (
            <MolduraTabela>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Atendente</TableHead>
                    <TableHead className="text-right">Atendidos</TableHead>
                    <TableHead className="text-right">Concluídos</TableHead>
                    <TableHead className="text-right">SLA 1ª resp. violado</TableHead>
                    <TableHead className="text-right">SLA resolução violado</TableHead>
                    <TableHead className="text-right">Reaberturas</TableHead>
                    <TableHead className="text-right">Transferências</TableHead>
                    <TableHead className="text-right">Reclass. prazo maior</TableHead>
                    <TableHead className="text-right">CSAT</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {linhas.map((l) => (
                    <TableRow key={l.atendente_id}>
                      <TableCell className="font-semibold">{l.atendente}</TableCell>
                      <TableCell className="text-right tabular-nums">{l.atendidos}</TableCell>
                      <TableCell className="text-right tabular-nums">{l.concluidos}</TableCell>
                      <TableCell className={cn("text-right tabular-nums", l.sla_primeira_resposta_violado > 0 && "font-semibold text-perigo")}>
                        {l.sla_primeira_resposta_violado}
                      </TableCell>
                      <TableCell className={cn("text-right tabular-nums", l.sla_resolucao_violado > 0 && "font-semibold text-perigo")}>
                        {l.sla_resolucao_violado}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{l.reaberturas}</TableCell>
                      <TableCell className="text-right tabular-nums">{l.transferencias}</TableCell>
                      <TableCell className={cn("text-right tabular-nums", l.reclassificacoes_prazo_maior > 0 && "font-semibold text-alerta")}>
                        {l.reclassificacoes_prazo_maior}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {l.csat_medio == null ? "—" : `${decimal(l.csat_medio)} (${l.avaliacoes})`}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </MolduraTabela>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

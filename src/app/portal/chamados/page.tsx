import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"
import { ChevronRight, Inbox, Plus } from "lucide-react"

import { CabecalhoPagina } from "@/components/cabecalho-pagina"
import { StatusBadge } from "@/components/chamados/status-badge"
import { EstadoVazio } from "@/components/estado-vazio"
import { CarregandoTabela, ErroCarregar } from "@/components/tabela-estados"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { contextoPortal, obterFuso } from "@/lib/contexto"
import { formatarDataHora } from "@/lib/sla"
import { FILTRO_ABERTOS, FILTRO_TODOS } from "./constantes"
import { FiltrosPortal } from "./filtros"

export const metadata: Metadata = { title: "Meus chamados" }

export default function MeusChamados({ searchParams }: PageProps<"/portal/chamados">) {
  return (
    <>
      <CabecalhoPagina
        titulo="Chamados"
        descricao="Acompanhe seus chamados e converse com a equipe por aqui."
        acoes={
          <Button asChild>
            <Link href="/portal/chamados/novo">
              <Plus /> Abrir chamado
            </Link>
          </Button>
        }
      />
      <Suspense fallback={<CarregandoTabela />}>
        <Lista searchParams={searchParams} />
      </Suspense>
    </>
  )
}

const ENCERRADOS = "(concluido,cancelado)"

async function Lista({ searchParams }: { searchParams: PageProps<"/portal/chamados">["searchParams"] }) {
  const params = await searchParams
  const filtroStatus = typeof params.status === "string" ? params.status : FILTRO_ABERTOS
  const soMeus = params.meus === "1"
  const { sessao, adm, atd } = await contextoPortal()
  const fuso = await obterFuso()

  let consulta = atd
    .from("chamados")
    .select("id, numero, assunto, comportamento, aberto_em, atualizado_em, produto_id, solicitante_id, avaliado_em, status(nome, cor)")
    .order("atualizado_em", { ascending: false })
    .limit(100)
  // Filtros de interface: o RLS já limita aos chamados do solicitante (ou do cliente, para o gerente)
  if (filtroStatus === FILTRO_ABERTOS) consulta = consulta.not("comportamento", "in", ENCERRADOS)
  else if (filtroStatus !== FILTRO_TODOS && /^\d+$/.test(filtroStatus)) consulta = consulta.eq("status_id", Number(filtroStatus))
  if (sessao.gerente && soMeus) consulta = consulta.eq("solicitante_id", sessao.usuarioId)

  const [chamados, status, produtos, solicitantes] = await Promise.all([
    consulta,
    atd.from("status").select("id, nome, cor").eq("ativo", true).order("ordem"),
    adm.from("produtos").select("id, nome"),
    sessao.gerente ? adm.from("solicitantes").select("id, nome") : Promise.resolve({ data: [] as { id: number; nome: string }[] }),
  ])
  const nomeProduto = new Map((produtos.data ?? []).map((p) => [p.id, p.nome]))
  const nomeSolicitante = new Map((solicitantes.data ?? []).map((s) => [s.id, s.nome]))

  return (
    <div className="space-y-4">
      <FiltrosPortal status={status.data ?? []} gerente={sessao.gerente} />
      {chamados.error ? (
        <ErroCarregar oQue="os chamados" />
      ) : chamados.data.length === 0 ? (
        <EstadoVazio
          icone={Inbox}
          titulo={filtroStatus === FILTRO_ABERTOS ? "Nenhum chamado em andamento" : "Nenhum chamado encontrado"}
          descricao="Quando precisar de ajuda, abra um chamado e acompanhe por aqui."
        >
          <Button asChild variant="outline">
            <Link href="/portal/chamados/novo">Abrir chamado</Link>
          </Button>
        </EstadoVazio>
      ) : (
        <ul className="divide-y overflow-hidden rounded-xl border border-border/70 bg-card">
          {chamados.data.map((c) => {
            const aguardando = c.comportamento === "aguardando_solicitante"
            const avaliar = c.comportamento === "concluido" && !c.avaliado_em && c.solicitante_id === sessao.usuarioId
            return (
              <li key={c.id}>
                <Link
                  href={`/portal/chamados/${c.numero}`}
                  className="flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-muted/50"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-muted-foreground">{c.numero}</span>
                      {c.status && <StatusBadge nome={c.status.nome} cor={c.status.cor} />}
                      {aguardando && <Badge variant="alerta">Aguardando sua resposta</Badge>}
                      {avaliar && <Badge variant="terciaria">Avalie o atendimento</Badge>}
                    </div>
                    <p className="truncate font-semibold">{c.assunto}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {[
                        nomeProduto.get(c.produto_id),
                        sessao.gerente && c.solicitante_id !== sessao.usuarioId ? nomeSolicitante.get(c.solicitante_id) : null,
                        `atualizado em ${formatarDataHora(c.atualizado_em, fuso)}`,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                </Link>
              </li>
            )
          })}
        </ul>
      )}
      {chamados.data?.length === 100 && (
        <p className="text-center text-xs text-muted-foreground">Mostrando os 100 chamados mais recentes.</p>
      )}
    </div>
  )
}

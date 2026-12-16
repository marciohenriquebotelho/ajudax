import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"
import { CheckCircle2, ExternalLink } from "lucide-react"

import { CabecalhoPagina } from "@/components/cabecalho-pagina"
import { TabelaChamados } from "@/components/chamados/tabela-chamados"
import { AtualizacaoTempoReal } from "@/components/chamados/tempo-real"
import { EstadoVazio } from "@/components/estado-vazio"
import { ErroCarregar } from "@/components/tabela-estados"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { completarLinhas, ordenarPorPrioridade, proximoVencimento, rotulosSla, SELECT_LISTA, type LinhaChamado, type LinhaChamadoBruta } from "@/lib/chamados"
import { COLUNAS_PADRAO, ehColuna, filtrosParaBusca, type ColunaChamado } from "@/lib/colunas-chamados"
import { contextoInterno, obterFuso } from "@/lib/contexto"
import { carregarOpcoesFiltro, carregarSubsetores, consultarChamados, idsCorresponsavel, lerFiltros } from "@/lib/filtros-chamados"
import { cn } from "@/lib/utils"
import { AgendaTimeline, type EventoDia, type PrazoDia } from "./agenda-timeline"
import { CardsEquipe, ListaCompacta, porVencimento } from "./cards-equipe"
import { AcoesCard, EditorCard, type CardPainel } from "./painel-cards"

/** Data (aaaa-mm-dd) e hora (HH:mm) de um instante, no fuso da empresa. */
function partesFuso(iso: string, fuso: string) {
  const d = new Date(iso)
  return {
    data: new Intl.DateTimeFormat("en-CA", { timeZone: fuso, year: "numeric", month: "2-digit", day: "2-digit" }).format(d),
    hora: new Intl.DateTimeFormat("pt-BR", { timeZone: fuso, hour: "2-digit", minute: "2-digit", hour12: false }).format(d),
  }
}

export const metadata: Metadata = { title: "Painel Operacional" }

export default function PainelOperacional() {
  return (
    <>
      <CabecalhoPagina
        titulo="Painel Operacional"
        descricao="O seu trabalho, os prazos em risco e o que cada pessoa da equipe tem em mãos."
        acoes={<AtualizacaoTempoReal />}
      />
      <Suspense fallback={<Carregando />}>
        <Painel />
      </Suspense>
    </>
  )
}

function Carregando() {
  return (
    <>
      <div className="grid grid-cols-3 gap-3">
        {Array.from({ length: 3 }, (_, i) => (
          <Skeleton key={i} className="h-20 rounded-xl" />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Skeleton className="h-96 rounded-xl" />
        <Skeleton className="h-96 rounded-xl" />
      </div>
    </>
  )
}

/** Fora do trabalho do dia: concluídos e cancelados acabaram. */
const FINAIS = "(concluido,cancelado)"
const LIMITE = 100
const LIMITE_CARD = 50
const LIMITE_EQUIPE = 500
/** A tabela já vem com moldura própria; dentro de um card do painel, a borda fica só no card. */
const SEM_MOLDURA = "[&>div]:rounded-none [&>div]:border-0"
/** Fundos suaves dos tiles de indicadores (bento), na ordem Meus / Vencendo / Vencidos. */
const CORES_TILE = ["bg-primary/10", "bg-alerta-suave", "bg-perigo-suave"]

/** "4 horas", "1 dia" — antecedência do aviso de SLA (parâmetro da empresa). */
function textoAntecedencia(valor: number, unidade: string) {
  const u = unidade.toLowerCase()
  return `${valor} ${valor === 1 ? u.replace(/s$/, "") : u}`
}

async function Painel() {
  const { sessao, adm, atd } = await contextoInterno()
  const [fuso, rotulos, corresponsavel, subsetores] = await Promise.all([
    obterFuso(),
    rotulosSla(atd),
    idsCorresponsavel(atd, sessao.usuarioId),
    carregarSubsetores(adm),
  ])
  const ctx = { usuarioId: sessao.usuarioId, fuso, corresponsavel, subsetores }

  // "Meus": responsável principal ou corresponsável. O RLS já restringe aos setores do atendente.
  const minhaResponsabilidade = corresponsavel.length
    ? `responsavel_id.eq.${sessao.usuarioId},id.in.(${corresponsavel.join(",")})`
    : `responsavel_id.eq.${sessao.usuarioId}`

  const [meus, prazo, parametros, cards, opcoes, pessoas] = await Promise.all([
    atd.from("chamados").select(SELECT_LISTA).or(minhaResponsabilidade).not("comportamento", "in", FINAIS).limit(LIMITE),
    atd.from("chamados").select(SELECT_LISTA).in("situacao_sla", ["vencido", "proximo"]).order("vence_resolucao_em").limit(LIMITE),
    atd.from("parametros_empresa").select("aviso_sla_valor, unidades_tempo(nome)").maybeSingle(),
    atd.from("paineis_cards").select("id, nome, filtros, colunas").order("ordem").order("id"),
    carregarOpcoesFiltro(adm, atd, sessao.usuarioId),
    adm.from("usuarios_internos").select("id, nome, disponivel, usuario_setores(setor_id)").eq("ativo", true).order("nome"),
  ])
  if (meus.error || prazo.error || pessoas.error) return <ErroCarregar oQue="o painel" />

  // Equipe: o administrador vê todos; os demais, quem divide setor com eles (o RLS só mostra
  // chamados desses setores). Sem você: os seus já estão em "Meus chamados".
  const meusSetores = new Set(pessoas.data.find((p) => p.id === sessao.usuarioId)?.usuario_setores.map((u) => u.setor_id))
  const equipe = pessoas.data
    .filter((p) => p.id !== sessao.usuarioId)
    .filter((p) => sessao.perfil === "administrador" || p.usuario_setores.some((u) => meusSetores.has(u.setor_id)))
    .map(({ id, nome, disponivel }) => ({ id, nome, disponivel }))
  const chamadosEquipe = equipe.length
    ? await atd
        .from("chamados")
        .select(SELECT_LISTA)
        .in("responsavel_id", equipe.map((m) => m.id))
        .not("comportamento", "in", FINAIS)
        .order("vence_resolucao_em")
        .limit(LIMITE_EQUIPE)
    : { data: [], error: null }
  if (chamadosEquipe.error) return <ErroCarregar oQue="o painel" />

  const completar = (d: unknown) => completarLinhas(adm, d as LinhaChamadoBruta[])
  const meusCards: CardPainel[] = (cards.data ?? []).map((c) => ({
    id: c.id,
    nome: c.nome,
    filtros: lerFiltros((c.filtros ?? {}) as Record<string, unknown>),
    colunas: (c.colunas ?? []).filter(ehColuna),
  }))

  const [linhasMeus, linhasPrazo, linhasEquipe, linhasCards] = await Promise.all([
    completar(meus.data),
    completar(prazo.data),
    completar(chamadosEquipe.data),
    Promise.all(
      meusCards.map(async (card) => {
        const r = await consultarChamados(atd, card.filtros, ctx).limit(LIMITE_CARD)
        return r.error ? null : completar(r.data)
      })
    ),
  ])
  const meusOrdenados = ordenarPorPrioridade(linhasMeus)
  const prazoOrdenado = [...linhasPrazo].sort(porVencimento)
  const vencidos = linhasPrazo.filter((l) => l.situacao_sla === "vencido").length
  const agora = new Date()
  const contexto = { rotulosSla: rotulos, fuso, agora }

  const aviso = parametros.data
    ? textoAntecedencia(parametros.data.aviso_sla_valor, parametros.data.unidades_tempo?.nome ?? "horas")
    : null

  const indicadores: { rotulo: string; valor: number; cor: string; href: string }[] = [
    { rotulo: "Meus chamados", valor: linhasMeus.length, cor: "text-primary", href: "/app/chamados?resp=eu" },
    { rotulo: "Vencendo", valor: linhasPrazo.length - vencidos, cor: "text-alerta", href: "/app/chamados?sla=proximo" },
    { rotulo: "Vencidos", valor: vencidos, cor: "text-perigo", href: "/app/chamados?sla=vencido" },
  ]

  const tabela = (linhas: LinhaChamado[], colunas: ColunaChamado[] = COLUNAS_PADRAO) => (
    <TabelaChamados linhas={linhas} rotulosSla={rotulos} fuso={fuso} agora={agora} colunas={colunas} />
  )

  // --- Agenda operacional: calendário de prazos de SLA + timeline do dia ---
  const agoraPartes = partesFuso(new Date().toISOString(), fuso)
  const hoje = agoraPartes.data
  const desdeEventos = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString()
  const [prazosR, eventosR, tiposEv] = await Promise.all([
    atd
      .from("chamados")
      .select(SELECT_LISTA)
      .not("comportamento", "in", FINAIS)
      .or("vence_resolucao_em.not.is.null,vence_primeira_resposta_em.not.is.null")
      .order("vence_resolucao_em")
      .limit(LIMITE_EQUIPE),
    atd
      .from("chamado_eventos")
      .select("id, chamado_id, tipo, autor_id, motivo, criado_em")
      .gte("criado_em", desdeEventos)
      .order("criado_em", { ascending: false })
      .limit(400),
    atd.from("tipos_evento").select("codigo, nome"),
  ])
  const linhasAgenda = await completar(prazosR.data)
  const idsEvento = [...new Set((eventosR.data ?? []).map((e) => e.chamado_id))]
  const [chamadosEvento, autoresInt] = await Promise.all([
    atd.from("chamados").select("id, numero, assunto").in("id", idsEvento.length ? idsEvento : [-1]),
    adm.from("usuarios_internos").select("user_id, nome"),
  ])
  const refChamado = new Map((chamadosEvento.data ?? []).map((c) => [c.id, c]))
  const nomeAutor = new Map((autoresInt.data ?? []).map((a) => [a.user_id, a.nome]))
  const nomeTipo = new Map((tiposEv.data ?? []).map((t) => [t.codigo, t.nome]))

  const prazosAgenda: PrazoDia[] = []
  for (const l of linhasAgenda) {
    const dv = proximoVencimento(l)
    if (!dv) continue
    const { data, hora } = partesFuso(dv, fuso)
    prazosAgenda.push({
      id: l.id,
      numero: l.numero,
      assunto: l.assunto,
      cliente: l.cliente,
      responsavel: l.responsavel,
      data,
      hora,
      vencido: l.situacao_sla === "vencido",
      proximo: l.situacao_sla === "proximo",
    })
  }
  const eventosAgenda: EventoDia[] = (eventosR.data ?? []).map((e) => {
    const { data, hora } = partesFuso(e.criado_em, fuso)
    const c = refChamado.get(e.chamado_id)
    return {
      id: e.id,
      numero: c?.numero ?? null,
      assunto: c?.assunto ?? null,
      tipo: nomeTipo.get(e.tipo) ?? e.tipo,
      tipoCodigo: e.tipo,
      autor: e.autor_id ? (nomeAutor.get(e.autor_id) ?? "Usuário") : "Sistema",
      motivo: e.motivo,
      data,
      hora,
    }
  })

  return (
    <>
      {/* Bento: trabalho à esquerda, agenda operacional no trilho à direita */}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(300px,360px)] lg:items-start">
        <div className="space-y-4">
          {/* Indicadores em tiles coloridos; cada número abre a lista já filtrada */}
          <div className="grid grid-cols-3 gap-3">
            {indicadores.map(({ rotulo, valor, cor, href }, i) => (
              <Link key={rotulo} href={href} className="rounded-2xl focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none">
                <Card className={cn("h-full justify-between gap-3 border-0 py-4 transition-transform hover:-translate-y-0.5", CORES_TILE[i])}>
                  <p className="px-4 text-[11px] font-bold tracking-wide text-muted-foreground uppercase">{rotulo}</p>
                  <p className={cn("px-4 text-4xl font-extrabold tabular-nums", cor)}>{valor}</p>
                </Card>
              </Link>
            ))}
          </div>

          <div className="grid gap-4 xl:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)]">
            <Painelzinho titulo="Meus chamados" total={linhasMeus.length} limite={LIMITE} href="/app/chamados?resp=eu">
              {meusOrdenados.length ? (
                <div className={SEM_MOLDURA}>{tabela(meusOrdenados)}</div>
              ) : (
                <EstadoVazio
                  icone={CheckCircle2}
                  titulo="Nenhum chamado com você"
                  descricao="Os chamados chegam pela distribuição automática."
                  className="m-4 py-8"
                />
              )}
            </Painelzinho>

            <Painelzinho
              titulo="Prazos em risco"
              descricao={aviso ? `Vencidos e os que vencem em até ${aviso}, nos seus setores.` : "Vencidos e próximos do vencimento, nos seus setores."}
              total={linhasPrazo.length}
              limite={LIMITE}
              href="/app/chamados?sla=vencido,proximo"
            >
              <div className="relative min-h-72 flex-1">
                <ListaCompacta
                  chamados={prazoOrdenado}
                  mostrarResponsavel
                  vazio="Nenhum prazo em risco"
                  className="absolute inset-0"
                  {...contexto}
                />
              </div>
            </Painelzinho>
          </div>
        </div>

        <div className="lg:sticky lg:top-4">
          <AgendaTimeline hoje={hoje} agora={agoraPartes.hora} prazos={prazosAgenda} eventos={eventosAgenda} />
        </div>
      </div>

      {equipe.length > 0 && (
        <Secao
          titulo="Equipe"
          ponto="bg-terciaria"
          descricao="Chamados de cada pessoa como responsável principal, do vencimento mais próximo ao mais distante."
        >
          <CardsEquipe equipe={equipe} chamados={linhasEquipe} {...contexto} />
        </Secao>
      )}

      <Secao
        titulo="Meus cards"
        ponto="bg-invertida"
        descricao="Listas com os filtros que você escolher. Só você vê os seus cards."
        acoes={meusCards.length > 0 && <EditorCard opcoes={opcoes} compacto />}
      >
        {meusCards.length === 0 ? (
          <EditorCard opcoes={opcoes} />
        ) : (
          <div className="space-y-4">
            {meusCards.map((card, i) => {
              const linhas = linhasCards[i]
              const busca = filtrosParaBusca(card.filtros)
              return (
                <Painelzinho
                  key={card.id}
                  titulo={card.nome}
                  total={linhas?.length ?? 0}
                  limite={LIMITE_CARD}
                  acoes={
                    <>
                      <Button asChild variant="ghost" size="icon" className="size-7" aria-label="Abrir na lista de chamados" title="Abrir na lista de chamados">
                        <Link href={`/app/chamados${busca ? `?${busca}` : ""}`}>
                          <ExternalLink />
                        </Link>
                      </Button>
                      <EditorCard opcoes={opcoes} card={card} />
                      <AcoesCard card={card} primeiro={i === 0} ultimo={i === meusCards.length - 1} />
                    </>
                  }
                >
                  {linhas === null ? (
                    <ErroCarregar oQue="este card" detalhe="Revise os filtros do card." />
                  ) : linhas.length ? (
                    <div className={SEM_MOLDURA}>{tabela(linhas, card.colunas.length ? card.colunas : COLUNAS_PADRAO)}</div>
                  ) : (
                    <EstadoVazio icone={CheckCircle2} titulo="Nenhum chamado com estes filtros" className="m-4 py-8" />
                  )}
                </Painelzinho>
              )
            })}
          </div>
        )}
      </Secao>
    </>
  )
}

/** Seção do painel: título no mesmo estilo para todas, fora dos cards. */
function Secao({
  titulo,
  ponto,
  descricao,
  acoes,
  children,
}: {
  titulo: string
  ponto: string
  descricao?: string
  acoes?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <section className="space-y-3 pt-2">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className={cn("size-2 rounded-full", ponto)} />
        <h2 className="text-sm font-bold tracking-wide uppercase">{titulo}</h2>
        {acoes && <div className="ml-auto">{acoes}</div>}
        {descricao && <p className="basis-full text-xs text-muted-foreground">{descricao}</p>}
      </div>
      {children}
    </section>
  )
}

/** Card com título, total e atalho para a lista completa. */
function Painelzinho({
  titulo,
  descricao,
  total,
  limite,
  href,
  acoes,
  children,
}: {
  titulo: string
  descricao?: string
  total: number
  limite: number
  href?: string
  acoes?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <Card className="h-full gap-0 overflow-hidden py-0">
      <CardHeader className="flex flex-row flex-wrap items-center gap-x-2 gap-y-1 border-b px-4 py-3">
        <CardTitle className="text-sm">{titulo}</CardTitle>
        <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-semibold tabular-nums">
          {total}
          {total === limite && "+"}
        </span>
        <div className="ml-auto flex items-center">
          {acoes}
          {href && (
            <Button asChild variant="link" size="sm" className="h-7 px-1 text-xs">
              <Link href={href}>Ver todos</Link>
            </Button>
          )}
        </div>
        {descricao && <p className="basis-full text-xs text-muted-foreground">{descricao}</p>}
      </CardHeader>
      <CardContent className="flex flex-1 flex-col p-0">{children}</CardContent>
    </Card>
  )
}

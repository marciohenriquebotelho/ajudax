import type { Metadata } from "next"
import { cache, Suspense } from "react"
import { Layers } from "lucide-react"

import { StatusBadge } from "@/components/chamados/status-badge"
import { BotaoExcluir } from "@/components/admin/botao-excluir"
import { CabecalhoPagina } from "@/components/cabecalho-pagina"
import { EstadoVazio } from "@/components/estado-vazio"
import { CarregandoTabela, ErroCarregar } from "@/components/tabela-estados"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"
import { contextoAdmin } from "@/lib/contexto"
import { arvoreSetores, SELECT_SETOR } from "@/lib/setores"
import { cn } from "@/lib/utils"
import { excluirSetor } from "./acoes"
import { FormSetor, type OpcaoStatusSetor, type SetorPrincipal } from "./dialogos"

export const metadata: Metadata = { title: "Setores" }

export default function Setores() {
  return (
    <>
      <CabecalhoPagina
        titulo="Setores"
        descricao="Setores principais e seus subsetores. Quem está no setor principal vê e atende os chamados dos subsetores. O chamado vai para o setor da categoria, ou do produto quando a categoria não tem setor."
        acoes={
          <Suspense fallback={null}>
            <NovoSetor />
          </Suspense>
        }
      />
      <Suspense fallback={<CarregandoTabela />}>
        <ListaSetores />
      </Suspense>
    </>
  )
}

/** Status que podem ser padrão de setor (ativos e de atendimento em curso). Uma consulta por requisição. */
const statusParaSetor = cache(async (): Promise<OpcaoStatusSetor[] | null> => {
  const { atd } = await contextoAdmin()
  const { data, error } = await atd
    .from("status")
    .select("id, nome, cor, comportamentos_status(encerrado)")
    .eq("ativo", true)
    .order("ordem")
  if (error) return null
  return data.filter((s) => !s.comportamentos_status?.encerrado).map(({ id, nome, cor }) => ({ id, nome, cor }))
})

/** Setores com o total de pessoas, na ordem da árvore. Uma consulta por requisição. */
const carregarSetores = cache(async () => {
  const { adm } = await contextoAdmin()
  const { data, error } = await adm.from("setores").select(`${SELECT_SETOR}, usuario_setores(count)`)
  return error ? null : arvoreSetores(data)
})

function principaisDe(setores: NonNullable<Awaited<ReturnType<typeof carregarSetores>>>): SetorPrincipal[] {
  return setores.filter((s) => s.nivel === 0 && s.ativo).map(({ id, nome }) => ({ id, nome }))
}

async function NovoSetor() {
  const [status, setores] = await Promise.all([statusParaSetor(), carregarSetores()])
  return <FormSetor status={status ?? []} principais={principaisDe(setores ?? [])} />
}

async function ListaSetores() {
  const { atd } = await contextoAdmin()
  const [setores, padroes, status] = await Promise.all([
    carregarSetores(),
    atd.from("setor_status_padrao").select("setor_id, status(id, nome, cor)"),
    statusParaSetor(),
  ])
  if (!setores || padroes.error || !status) return <ErroCarregar oQue="os setores" />
  if (!setores.length) {
    return <EstadoVazio icone={Layers} titulo="Nenhum setor cadastrado" descricao="Crie o primeiro setor da equipe." />
  }
  const padraoDoSetor = new Map(padroes.data.map((p) => [p.setor_id, p.status]))
  const principais = principaisDe(setores)
  const grupos = setores
    .filter((s) => s.nivel === 0)
    .map((p) => ({ principal: p, subsetores: setores.filter((s) => s.setor_pai_id === p.id) }))

  type Item = (typeof setores)[number]
  const linha = (s: Item, subsetores: Item[]) => {
    const padrao = padraoDoSetor.get(s.id)
    const pessoas = s.usuario_setores[0]?.count ?? 0
    const setor = {
      id: s.id,
      nome: s.nome,
      ativo: s.ativo,
      statusPadraoId: padrao?.id ?? null,
      setorPaiId: s.setor_pai_id,
      temSubsetores: subsetores.length > 0,
    }
    return {
      detalhes: (
        <>
          <span className="w-24 text-sm text-muted-foreground">
            {pessoas} {pessoas === 1 ? "pessoa" : "pessoas"}
          </span>
          <span className="w-40">
            {padrao ? (
              <StatusBadge nome={padrao.nome} cor={padrao.cor} />
            ) : (
              <span className="text-sm text-muted-foreground" title="Status padrão: mantém o status do chamado">
                Mantém o status
              </span>
            )}
          </span>
          <span className="w-16">
            {s.ativo ? <Badge variant="sucesso">Ativo</Badge> : <Badge variant="neutra">Inativo</Badge>}
          </span>
        </>
      ),
      acoes: (
        <>
          <FormSetor setor={setor} status={status} principais={principais} />
          <BotaoExcluir nome={s.nome} oQue="o setor" acao={excluirSetor.bind(null, s.id)} />
        </>
      ),
    }
  }

  return (
    <div className="space-y-3">
      {grupos.map(({ principal, subsetores }) => {
        const p = linha(principal, subsetores)
        return (
          <Card key={principal.id} className="gap-0 overflow-hidden py-0">
            {/* Setor principal */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 bg-muted/40 px-4 py-3">
              <div className="flex min-w-0 flex-1 items-center gap-2">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Layers className="size-4" />
                </span>
                <span className="truncate font-bold">{principal.nome}</span>
                <span className="shrink-0 text-xs text-muted-foreground">
                  {subsetores.length === 0
                    ? "sem subsetores"
                    : `${subsetores.length} ${subsetores.length === 1 ? "subsetor" : "subsetores"}`}
                </span>
              </div>
              <div className="flex items-center gap-3">{p.detalhes}</div>
              <div className="flex items-center gap-1">
                {principal.ativo && (
                  <FormSetor status={status} principais={principais} paiPadrao={{ id: principal.id, nome: principal.nome }} />
                )}
                {p.acoes}
              </div>
            </div>

            {/* Subsetores, ligados ao principal por uma linha vertical */}
            {subsetores.length > 0 && (
              <ul className="py-1">
                {subsetores.map((s, i) => {
                  const f = linha(s, [])
                  const ultimo = i === subsetores.length - 1
                  return (
                    <li key={s.id} className="relative flex flex-wrap items-center gap-x-4 gap-y-2 py-2 pr-4 pl-12">
                      {/* ├─ / └─ */}
                      <span
                        aria-hidden
                        className={cn("absolute left-8 top-0 w-px bg-border", ultimo ? "h-1/2" : "h-full")}
                      />
                      <span aria-hidden className="absolute left-8 top-1/2 h-px w-3 bg-border" />
                      <span className="min-w-0 flex-1 truncate text-sm">{s.nome}</span>
                      <div className="flex items-center gap-3">{f.detalhes}</div>
                      <div className="flex items-center gap-1">{f.acoes}</div>
                    </li>
                  )
                })}
              </ul>
            )}
          </Card>
        )
      })}
    </div>
  )
}

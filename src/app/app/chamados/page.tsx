import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"
import { Plus, SearchX } from "lucide-react"

import { CabecalhoPagina } from "@/components/cabecalho-pagina"
import { TabelaChamados } from "@/components/chamados/tabela-chamados"
import { EstadoVazio } from "@/components/estado-vazio"
import { CarregandoTabela, ErroCarregar } from "@/components/tabela-estados"
import { Button } from "@/components/ui/button"
import { completarLinhas, rotulosSla, type LinhaChamadoBruta } from "@/lib/chamados"
import { carregarOpcoesFiltro, carregarSubsetores, consultarChamados, idsCorresponsavel, lerFiltros } from "@/lib/filtros-chamados"
import { contextoInterno, obterFuso } from "@/lib/contexto"
import { ABERTOS, POR_PAGINA } from "./constantes"
import { FiltrosChamados } from "./filtros"

export const metadata: Metadata = { title: "Chamados" }

export default function ListaChamados({ searchParams }: PageProps<"/app/chamados">) {
  return (
    <>
      <CabecalhoPagina
        titulo="Central de Atendimento"
        descricao="Chamados dos seus setores, com filtros por status, cliente, produto e situação de SLA."
        acoes={
          <Button asChild>
            <Link href="/app/chamados/novo">
              <Plus />
              Abrir chamado
            </Link>
          </Button>
        }
      />
      <Suspense fallback={<CarregandoTabela linhas={8} />}>
        <Conteudo searchParams={searchParams} />
      </Suspense>
    </>
  )
}

async function Conteudo({ searchParams }: { searchParams: PageProps<"/app/chamados">["searchParams"] }) {
  const params = await searchParams
  const { sessao, adm, atd } = await contextoInterno()
  const fuso = await obterFuso()
  const filtros = lerFiltros(params)
  const pagina = Math.max(1, Number(filtros.pagina) || 1)
  const [corresponsavel, subsetores] = await Promise.all([idsCorresponsavel(atd, sessao.usuarioId), carregarSubsetores(adm)])

  const consulta = consultarChamados(atd, filtros, { usuarioId: sessao.usuarioId, fuso, corresponsavel, subsetores }, { contar: true })
    .range((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA - 1)

  const [resultado, rotulos, opcoes] = await Promise.all([
    consulta,
    rotulosSla(atd),
    carregarOpcoesFiltro(adm, atd, sessao.usuarioId),
  ])
  if (resultado.error) return <ErroCarregar oQue="os chamados" detalhe={filtros.q ? "Revise o texto da busca." : undefined} />

  const linhas = await completarLinhas(adm, resultado.data as unknown as LinhaChamadoBruta[])
  const total = resultado.count ?? linhas.length
  const paginas = Math.max(1, Math.ceil(total / POR_PAGINA))

  const link = (p: number) => {
    const novos = new URLSearchParams(
      Object.entries(params).flatMap(([k, v]) => (typeof v === "string" ? [[k, v]] : []))
    )
    novos.set("pagina", String(p))
    return `/app/chamados?${novos}`
  }

  return (
    <div className="space-y-4">
      <FiltrosChamados opcoes={opcoes} padraoComportamento={ABERTOS} />
      {linhas.length === 0 ? (
        <EstadoVazio
          icone={SearchX}
          titulo="Nenhum chamado encontrado"
          descricao="Ajuste os filtros ou a busca para ver outros chamados."
        />
      ) : (
        <>
          <TabelaChamados
            linhas={linhas}
            rotulosSla={rotulos}
            fuso={fuso}
            agora={new Date()}
            colunas={["cliente", "setor", "status", "prioridade", "sla", "responsavel"]}
          />
          <nav className="flex items-center justify-between gap-3 text-sm text-muted-foreground" aria-label="Paginação">
            <span>
              {total} {total === 1 ? "chamado" : "chamados"}
              {paginas > 1 && ` · página ${pagina} de ${paginas}`}
            </span>
            {paginas > 1 && (
              <div className="flex gap-2">
                <Button asChild variant="outline" size="sm" className={pagina <= 1 ? "pointer-events-none opacity-50" : ""}>
                  <Link href={link(pagina - 1)} aria-disabled={pagina <= 1}>
                    Anterior
                  </Link>
                </Button>
                <Button asChild variant="outline" size="sm" className={pagina >= paginas ? "pointer-events-none opacity-50" : ""}>
                  <Link href={link(pagina + 1)} aria-disabled={pagina >= paginas}>
                    Próxima
                  </Link>
                </Button>
              </div>
            )}
          </nav>
        </>
      )}
    </div>
  )
}

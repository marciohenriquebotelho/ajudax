import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Suspense } from "react"
import { ArrowLeft } from "lucide-react"

import { CabecalhoPagina } from "@/components/cabecalho-pagina"
import { CarregandoTabela } from "@/components/tabela-estados"
import { contextoInterno, obterFuso } from "@/lib/contexto"
import { paraCampoDataHora } from "@/lib/frota"
import { carregarItens, carregarVistoria, lerId, montarAvaliacoes } from "../../dados"
import { FormDevolucao } from "../../form-devolucao"

export const metadata: Metadata = { title: "Devolução" }

export default function Devolucao({ params }: PageProps<"/app/frota/vistorias/[id]/devolucao">) {
  return (
    <Suspense fallback={<CarregandoTabela linhas={8} />}>
      <Conteudo params={params} />
    </Suspense>
  )
}

async function Conteudo({ params }: { params: PageProps<"/app/frota/vistorias/[id]/devolucao">["params"] }) {
  const id = lerId((await params).id)
  if (!id) notFound()

  const { sessao, frt } = await contextoInterno()
  const [vistoria, itens, fuso] = await Promise.all([carregarVistoria(frt, id), carregarItens(frt), obterFuso()])
  if (!vistoria || vistoria.tipo !== "viagem") notFound()

  const placa = vistoria.veiculos?.placa ?? ""
  const voltarPara = placa ? `/app/frota/veiculos/${encodeURIComponent(placa)}` : "/app/frota/vistorias"

  return (
    <>
      <Link
        href={voltarPara}
        className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        {placa || "Vistorias"}
      </Link>
      <CabecalhoPagina titulo={`Devolução · ${placa}`} />
      <FormDevolucao
        vistoriaId={vistoria.id}
        empresaId={sessao.empresaId}
        itens={itens}
        voltarPara={voltarPara}
        valores={{
          devolvidoEm: paraCampoDataHora(vistoria.devolvido_em ?? new Date(), fuso),
          odometroFinal: vistoria.odometro_final?.toString() ?? "",
          avaliacoes: montarAvaliacoes(itens, vistoria, "devolucao"),
        }}
      />
    </>
  )
}

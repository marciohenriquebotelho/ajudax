import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Suspense } from "react"
import { ArrowLeft } from "lucide-react"

import { CabecalhoPagina } from "@/components/cabecalho-pagina"
import { CarregandoTabela } from "@/components/tabela-estados"
import { contextoInterno, obterFuso } from "@/lib/contexto"
import { paraCampoDataHora } from "@/lib/frota"
import { formatarDataHora } from "@/lib/sla"
import { assinarFotos, carregarItens, carregarUsuarios, carregarVistoria, lerId } from "../../dados"
import { FormConferencia } from "../../form-conferencia"

export const metadata: Metadata = { title: "Conferência" }

export default function Conferencia({ params }: PageProps<"/app/frota/vistorias/[id]/conferencia">) {
  return (
    <Suspense fallback={<CarregandoTabela linhas={8} />}>
      <Conteudo params={params} />
    </Suspense>
  )
}

async function Conteudo({ params }: { params: PageProps<"/app/frota/vistorias/[id]/conferencia">["params"] }) {
  const id = lerId((await params).id)
  if (!id) notFound()

  const { sessao, supabase, adm, frt } = await contextoInterno()
  const [vistoria, itens, usuarios, fuso] = await Promise.all([
    carregarVistoria(frt, id),
    carregarItens(frt),
    carregarUsuarios(adm),
    obterFuso(),
  ])
  if (!vistoria || vistoria.tipo !== "viagem") notFound()

  const nomeItem = new Map(itens.map((i) => [i.codigo, i.nome]))

  // Comparativo retirada × devolução para o gestor.
  const avalFase = (fase: string) =>
    new Map(
      vistoria.vistoria_avaliacoes
        .filter((a) => a.fase === fase)
        .map((a) => [a.item_codigo, { situacao: a.situacao, observacao: a.observacao }])
    )
  const retMap = avalFase("retirada")
  const devMap = avalFase("devolucao")
  const comparativo = itens.map((i) => ({
    item: i.nome,
    retirada: retMap.get(i.codigo) ?? null,
    devolucao: devMap.get(i.codigo) ?? null,
  }))

  const alteradas = vistoria.anexos.filter((a) => a.item_codigo)
  const assinadas = await assinarFotos(supabase, alteradas)
  const fotosAlteradas = assinadas.map((f, i) => ({
    id: f.id,
    nome: f.nome,
    url: f.url,
    item: nomeItem.get(alteradas[i].item_codigo ?? "") ?? alteradas[i].item_codigo ?? "",
  }))

  const placa = vistoria.veiculos?.placa ?? ""
  const voltarPara = "/app/frota"
  const opcoesUsuario = usuarios
    .filter((u) => u.ativo || u.id === vistoria.gestor_id)
    .map((u) => ({ valor: String(u.id), rotulo: u.nome }))
  const devolucaoTexto = vistoria.devolvido_em ? formatarDataHora(vistoria.devolvido_em, fuso) : "Ainda não devolvido"

  return (
    <>
      <Link
        href={voltarPara}
        className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        Frota
      </Link>
      <CabecalhoPagina titulo={`Conferência · ${placa}`} />
      <FormConferencia
        vistoriaId={vistoria.id}
        usuarios={opcoesUsuario}
        devolucaoTexto={devolucaoTexto}
        fotosAlteradas={fotosAlteradas}
        comparativo={comparativo}
        voltarPara={voltarPara}
        valores={{
          gestorId: String(vistoria.gestor_id ?? sessao.usuarioId ?? ""),
          analiseEm: paraCampoDataHora(vistoria.analise_em ?? new Date(), fuso),
          situacaoCondizente: vistoria.situacao_condizente ?? true,
          aptoProxima: vistoria.apto_proxima ?? true,
          combustivelAdequado: vistoria.combustivel_adequado ?? true,
        }}
      />
    </>
  )
}

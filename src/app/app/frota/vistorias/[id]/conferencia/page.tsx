import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Suspense } from "react"
import { ArrowLeft } from "lucide-react"

import { CabecalhoPagina } from "@/components/cabecalho-pagina"
import { CarregandoTabela } from "@/components/tabela-estados"
import { contextoInterno, obterFuso } from "@/lib/contexto"
import { paraCampoDataHora } from "@/lib/frota"
import { carregarUsuarios, carregarVistoria, lerId } from "../../dados"
import { FormConferencia } from "../../form-conferencia"

export const metadata: Metadata = { title: "Conferência" }

export default function Conferencia({ params }: PageProps<"/app/frota/vistorias/[id]/conferencia">) {
  return (
    <Suspense fallback={<CarregandoTabela linhas={6} />}>
      <Conteudo params={params} />
    </Suspense>
  )
}

async function Conteudo({ params }: { params: PageProps<"/app/frota/vistorias/[id]/conferencia">["params"] }) {
  const id = lerId((await params).id)
  if (!id) notFound()

  const { sessao, adm, frt } = await contextoInterno()
  const [vistoria, usuarios, fuso] = await Promise.all([
    carregarVistoria(frt, id),
    carregarUsuarios(adm),
    obterFuso(),
  ])
  if (!vistoria || vistoria.tipo !== "viagem") notFound()

  const placa = vistoria.veiculos?.placa ?? ""
  const voltarPara = placa ? `/app/frota/veiculos/${encodeURIComponent(placa)}` : "/app/frota/vistorias"
  const opcoesUsuario = usuarios
    .filter((u) => u.ativo || u.id === vistoria.gestor_id)
    .map((u) => ({ valor: String(u.id), rotulo: u.nome }))

  const valores = {
    gestorId: String(vistoria.gestor_id ?? sessao.usuarioId ?? ""),
    devolvidoEm: paraCampoDataHora(vistoria.devolvido_em ?? new Date(), fuso),
    analiseEm: paraCampoDataHora(vistoria.analise_em ?? new Date(), fuso),
    odometroFinal: vistoria.odometro_final?.toString() ?? "",
    // Checklist de devolução já vem marcado como OK.
    situacaoCondizente: vistoria.situacao_condizente ?? true,
    aptoProxima: vistoria.apto_proxima ?? true,
    combustivelAdequado: vistoria.combustivel_adequado ?? true,
    obsEntrega: vistoria.obs_entrega ?? "",
  }

  return (
    <>
      <Link
        href={voltarPara}
        className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        {placa || "Vistorias"}
      </Link>
      <CabecalhoPagina titulo={`Conferência · ${placa}`} descricao="Devolução e checagem do veículo" />
      <FormConferencia vistoriaId={vistoria.id} usuarios={opcoesUsuario} valores={valores} voltarPara={voltarPara} />
    </>
  )
}

import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Suspense } from "react"
import { ArrowLeft } from "lucide-react"

import { CabecalhoPagina } from "@/components/cabecalho-pagina"
import { CarregandoTabela } from "@/components/tabela-estados"
import { contextoInterno, obterFuso } from "@/lib/contexto"
import { paraCampoDataHora } from "@/lib/frota"
import {
  carregarItens,
  carregarUsuarios,
  carregarVeiculosProprios,
  carregarVistoria,
  lerId,
  montarAvaliacoes,
  numeroChamado,
} from "../../dados"
import { FormRetirada } from "../../form-retirada"
import { FormVistoria } from "../../formulario"
import { valoresVistoria } from "../../valores"

export const metadata: Metadata = { title: "Editar vistoria" }

export default function EditarVistoria({ params }: PageProps<"/app/frota/vistorias/[id]/editar">) {
  return (
    <Suspense fallback={<CarregandoTabela linhas={10} />}>
      <Conteudo params={params} />
    </Suspense>
  )
}

async function Conteudo({ params }: { params: PageProps<"/app/frota/vistorias/[id]/editar">["params"] }) {
  const id = lerId((await params).id)
  if (!id) notFound()

  const { sessao, adm, atd, frt } = await contextoInterno()
  const [vistoria, itens, veiculos, usuarios, fuso] = await Promise.all([
    carregarVistoria(frt, id),
    carregarItens(frt),
    carregarVeiculosProprios(frt),
    carregarUsuarios(adm),
    obterFuso(),
  ])
  if (!vistoria) notFound()
  const chamado = await numeroChamado(atd, vistoria.chamado_id)

  const tipo = vistoria.tipo === "inicial" ? "inicial" : "viagem"
  const placa = vistoria.veiculos?.placa ?? ""
  const voltarPara = `/app/frota/vistorias/${vistoria.id}`
  const naFicha = [vistoria.motorista_id, vistoria.gestor_id]
  const opcoesUsuario = usuarios
    .filter((u) => u.ativo || naFicha.includes(u.id))
    .map((u) => ({ valor: String(u.id), rotulo: u.nome }))

  const cabecalho = (
    <>
      <Link
        href={voltarPara}
        className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        Vistoria
      </Link>
      <CabecalhoPagina
        titulo={`Editar ${tipo === "inicial" ? "trâmite inicial" : "retirada"} · ${placa}`}
      />
    </>
  )

  if (tipo === "viagem") {
    return (
      <>
        {cabecalho}
        <FormRetirada
          vistoriaId={vistoria.id}
          empresaId={sessao.empresaId}
          veiculoId={vistoria.veiculo_id}
          veiculoRotulo={`${placa} · ${vistoria.veiculos?.modelo ?? ""}`}
          usuarios={opcoesUsuario}
          itens={itens}
          voltarPara={voltarPara}
          chamadoOculto={Boolean(vistoria.chamado_id && !chamado)}
          valores={{
            chamadoNumero: chamado?.numero ?? "",
            retiradaEm: paraCampoDataHora(vistoria.retirada_em, fuso),
            odometroInicial: vistoria.odometro_inicial?.toString() ?? "",
            motoristaId: String(vistoria.motorista_id ?? ""),
            obsRetirada: vistoria.obs_retirada ?? "",
            avaliacoes: montarAvaliacoes(itens, vistoria, "retirada"),
          }}
        />
      </>
    )
  }

  return (
    <>
      {cabecalho}
      <FormVistoria
        tipo="inicial"
        vistoriaId={vistoria.id}
        empresaId={sessao.empresaId}
        veiculos={veiculos
          .filter((v) => v.ativo || v.id === vistoria.veiculo_id)
          .map((v) => ({ valor: String(v.id), rotulo: `${v.placa} · ${v.modelo}` }))}
        usuarios={opcoesUsuario}
        itens={itens}
        voltarPara={voltarPara}
        valores={valoresVistoria(itens, fuso, { vistoria, chamadoNumero: chamado?.numero ?? null })}
      />
    </>
  )
}

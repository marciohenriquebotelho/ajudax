import type { Metadata } from "next"
import Link from "next/link"
import { notFound, redirect } from "next/navigation"
import { Suspense } from "react"
import { ArrowLeft } from "lucide-react"

import { CabecalhoPagina } from "@/components/cabecalho-pagina"
import { EstadoVazio } from "@/components/estado-vazio"
import { CarregandoTabela } from "@/components/tabela-estados"
import { Button } from "@/components/ui/button"
import { contextoInterno, obterFuso } from "@/lib/contexto"
import { paraCampoDataHora } from "@/lib/frota"
import { carregarItens, carregarUsuarios, carregarVeiculosProprios, montarAvaliacoes } from "../dados"
import { FormRetirada } from "../form-retirada"
import { FormVistoria } from "../formulario"
import { valoresVistoria } from "../valores"

export const metadata: Metadata = { title: "Nova vistoria" }

export default function NovaVistoria({ searchParams }: PageProps<"/app/frota/vistorias/nova">) {
  return (
    <Suspense fallback={<CarregandoTabela linhas={10} />}>
      <Conteudo searchParams={searchParams} />
    </Suspense>
  )
}

async function Conteudo({ searchParams }: { searchParams: PageProps<"/app/frota/vistorias/nova">["searchParams"] }) {
  const params = await searchParams
  const tipo = params.tipo === "inicial" ? "inicial" : "viagem"
  const placa = typeof params.veiculo === "string" ? params.veiculo.toUpperCase() : ""

  const { sessao, adm, frt } = await contextoInterno()
  const fuso = await obterFuso()
  const [itens, veiculos, usuarios] = await Promise.all([
    carregarItens(frt),
    carregarVeiculosProprios(frt),
    carregarUsuarios(adm),
  ])

  const escolhido = placa ? veiculos.find((v) => v.placa === placa) : undefined
  if (placa && !escolhido) notFound()
  if (tipo === "viagem" && !escolhido) notFound()

  if (tipo === "inicial") {
    if (!escolhido) notFound()
    const { data: existente } = await frt
      .from("vistorias")
      .select("id")
      .eq("veiculo_id", escolhido.id)
      .eq("tipo", "inicial")
      .maybeSingle()
    if (existente) redirect(`/app/frota/vistorias/${existente.id}`)
  }

  const voltarPara = escolhido ? `/app/frota/veiculos/${encodeURIComponent(escolhido.placa)}` : "/app/frota/vistorias"
  const opcoesUsuario = usuarios.filter((u) => u.ativo).map((u) => ({ valor: String(u.id), rotulo: u.nome }))

  const cabecalho = (titulo: string) => (
    <>
      <Link
        href={voltarPara}
        className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        {escolhido ? escolhido.placa : "Vistorias"}
      </Link>
      <CabecalhoPagina titulo={titulo} />
    </>
  )

  // --- Retirada (viagem) ---
  if (tipo === "viagem" && escolhido) {
    const { data: ultima } = await frt
      .from("vistorias")
      .select("odometro_final, odometro_inicial")
      .eq("veiculo_id", escolhido.id)
      .order("retirada_em", { ascending: false, nullsFirst: false })
      .limit(1)
      .maybeSingle()
    const odometroInicial = ultima?.odometro_final ?? ultima?.odometro_inicial ?? undefined

    return (
      <>
        {cabecalho(`Retirada · ${escolhido.placa}`)}
        <FormRetirada
          empresaId={sessao.empresaId}
          veiculoId={escolhido.id}
          veiculoRotulo={`${escolhido.placa} · ${escolhido.modelo}`}
          usuarios={opcoesUsuario}
          itens={itens}
          voltarPara={voltarPara}
          valores={{
            chamadoNumero: "",
            retiradaEm: paraCampoDataHora(new Date(), fuso),
            odometroInicial: odometroInicial?.toString() ?? "",
            motoristaId: String(sessao.usuarioId ?? ""),
            obsRetirada: "",
            avaliacoes: montarAvaliacoes(itens, null, "retirada"),
          }}
        />
      </>
    )
  }

  // --- Trâmite inicial ---
  const opcoesVeiculo = veiculos
    .filter((v) => v.ativo || v.id === escolhido?.id)
    .map((v) => ({ valor: String(v.id), rotulo: `${v.placa} · ${v.modelo}` }))

  return (
    <>
      {cabecalho(`Trâmite inicial · ${escolhido?.placa}`)}
      {!opcoesVeiculo.length ? (
        <EstadoVazio titulo="Nenhum veículo próprio ativo">
          <Button asChild variant="outline">
            <Link href="/app/frota">Ir para a frota</Link>
          </Button>
        </EstadoVazio>
      ) : (
        <FormVistoria
          tipo="inicial"
          empresaId={sessao.empresaId}
          veiculos={opcoesVeiculo}
          usuarios={opcoesUsuario}
          itens={itens}
          voltarPara={voltarPara}
          valores={valoresVistoria(itens, fuso, {
            veiculoId: escolhido?.id,
            gestorId: sessao.usuarioId,
            analiseInicial: new Date(),
          })}
        />
      )}
    </>
  )
}

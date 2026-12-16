import type { Metadata } from "next"
import { Car } from "lucide-react"
import { Suspense } from "react"

import { CabecalhoPagina } from "@/components/cabecalho-pagina"
import { EstadoVazio } from "@/components/estado-vazio"
import { CarregandoTabela, ErroCarregar } from "@/components/tabela-estados"
import { contextoInterno } from "@/lib/contexto"
import { BUCKET_FROTA } from "@/lib/frota"
import { AbasFrota } from "./abas"
import { GradeVeiculos, type VeiculoGrade } from "./grade-veiculos"

export const metadata: Metadata = { title: "Frota" }

export default function Frota() {
  return (
    <>
      <CabecalhoPagina titulo="Frota" />
      <AbasFrota />
      <Suspense fallback={<CarregandoTabela />}>
        <ConteudoFrota />
      </Suspense>
    </>
  )
}

async function ConteudoFrota() {
  const { sessao, supabase, adm, frt } = await contextoInterno()
  const [veiculos, internos] = await Promise.all([
    frt
      .from("veiculos")
      .select(
        "id, placa, modelo, marca, ano, cor, renavam, proprio, ativo, tipo, chassi, km_atual, valor_custo, rastreador_url, foto_caminho, observacoes, status, vistorias(tipo)"
      )
      .order("ativo", { ascending: false })
      .order("placa"),
    adm.from("usuarios_internos").select("id, nome").order("nome"),
  ])

  if (veiculos.error) return <ErroCarregar oQue="os veículos" />
  if (!veiculos.data.length) {
    return <EstadoVazio icone={Car} titulo="Nenhum veículo cadastrado" />
  }

  // Assina as fotos dos veículos que têm imagem cadastrada.
  const caminhos = veiculos.data.map((v) => v.foto_caminho).filter((c): c is string => !!c)
  const assinadas = caminhos.length
    ? (await supabase.storage.from(BUCKET_FROTA).createSignedUrls(caminhos, 3600)).data ?? []
    : []
  const urlPorCaminho = new Map(assinadas.map((a) => [a.path, a.signedUrl]))

  const motoristas = (internos.data ?? []).map((p) => ({ valor: String(p.id), rotulo: p.nome }))

  const lista: VeiculoGrade[] = veiculos.data.map(({ vistorias, ...v }) => ({
    ...v,
    foto: v.foto_caminho ? urlPorCaminho.get(v.foto_caminho) ?? null : null,
    temInicial: vistorias.some((x) => x.tipo === "inicial"),
    viagens: vistorias.filter((x) => x.tipo === "viagem").length,
  }))

  return <GradeVeiculos veiculos={lista} motoristas={motoristas} empresaId={sessao.empresaId} />
}

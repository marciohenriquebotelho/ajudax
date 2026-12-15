import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Suspense } from "react"
import { ArrowLeft } from "lucide-react"

import { CabecalhoPagina } from "@/components/cabecalho-pagina"
import { CarregandoTabela } from "@/components/tabela-estados"
import { contextoInterno, obterFuso } from "@/lib/contexto"
import {
  assinarFotos,
  carregarItens,
  carregarUsuarios,
  carregarVeiculosProprios,
  carregarVistoria,
  lerId,
  numeroChamado,
} from "../../dados"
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

  const { sessao, supabase, adm, atd, frt } = await contextoInterno()
  const [vistoria, itens, veiculos, usuarios, fuso] = await Promise.all([
    carregarVistoria(frt, id),
    carregarItens(frt),
    carregarVeiculosProprios(frt),
    carregarUsuarios(adm),
    obterFuso(),
  ])
  if (!vistoria) notFound()
  const [chamado, fotos] = await Promise.all([numeroChamado(atd, vistoria.chamado_id), assinarFotos(supabase, vistoria.anexos)])

  const tipo = vistoria.tipo === "inicial" ? "inicial" : "viagem"
  const voltarPara = `/app/frota/vistorias/${vistoria.id}`
  // Mantém nas listas quem já está na ficha, mesmo que tenha sido inativado
  const naFicha = [vistoria.motorista_id, vistoria.gestor_id]

  return (
    <>
      <Link
        href={voltarPara}
        className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        Vistoria
      </Link>
      <CabecalhoPagina
        titulo={`Editar ${tipo === "inicial" ? "trâmite inicial" : "vistoria de viagem"} · ${vistoria.veiculos?.placa ?? ""}`}
      />
      <FormVistoria
        tipo={tipo}
        vistoriaId={vistoria.id}
        empresaId={sessao.empresaId}
        veiculos={veiculos
          .filter((v) => v.ativo || v.id === vistoria.veiculo_id)
          .map((v) => ({ valor: String(v.id), rotulo: `${v.placa} · ${v.modelo}` }))}
        usuarios={usuarios
          .filter((u) => u.ativo || naFicha.includes(u.id))
          .map((u) => ({ valor: String(u.id), rotulo: u.nome }))}
        itens={itens}
        fotos={fotos}
        chamadoOculto={Boolean(vistoria.chamado_id && !chamado)}
        voltarPara={voltarPara}
        valores={valoresVistoria(itens, fuso, { vistoria, chamadoNumero: chamado?.numero ?? null })}
      />
    </>
  )
}

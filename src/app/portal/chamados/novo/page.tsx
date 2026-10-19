import type { Metadata } from "next"
import { Suspense } from "react"
import { PackageX } from "lucide-react"

import { CabecalhoPagina } from "@/components/cabecalho-pagina"
import { EstadoVazio } from "@/components/estado-vazio"
import { CarregandoTabela, ErroCarregar } from "@/components/tabela-estados"
import { contextoPortal } from "@/lib/contexto"
import { FormAbertura } from "./formulario"

export const metadata: Metadata = { title: "Abrir chamado" }

export default function AbrirChamado({ searchParams }: PageProps<"/portal/chamados/novo">) {
  return (
    <>
      <CabecalhoPagina titulo="Abrir chamado" descricao="Conte o que está acontecendo. Você acompanha tudo por aqui." />
      <Suspense fallback={<CarregandoTabela linhas={6} />}>
        <Conteudo searchParams={searchParams} />
      </Suspense>
    </>
  )
}

async function Conteudo({ searchParams }: { searchParams: PageProps<"/portal/chamados/novo">["searchParams"] }) {
  const { relacionado: numeroRelacionado } = await searchParams
  const { sessao, adm, atd } = await contextoPortal()

  const [produtos, categorias, prioridades, relacionado] = await Promise.all([
    adm.from("produtos").select("id, nome").order("nome"),
    atd.from("categorias").select("id, nome").order("ordem").order("nome"),
    atd.from("prioridades").select("id, nome, cor").order("ordem"),
    typeof numeroRelacionado === "string"
      ? atd.from("chamados").select("id, numero").eq("numero", numeroRelacionado.toUpperCase()).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ])
  if (produtos.error || categorias.error || prioridades.error) return <ErroCarregar oQue="o formulário" />
  if (!produtos.data.length) {
    return (
      <EstadoVazio
        icone={PackageX}
        titulo="Nenhum produto liberado"
        descricao="Sua empresa ainda não tem produtos vinculados no Ajudax. Fale com o suporte por outro canal."
      />
    )
  }

  return (
    <FormAbertura
      empresaId={sessao.empresaId}
      produtos={produtos.data.map((p) => ({ valor: String(p.id), rotulo: p.nome }))}
      categorias={categorias.data.map((c) => ({ valor: String(c.id), rotulo: c.nome }))}
      prioridades={prioridades.data.map((p) => ({ valor: String(p.id), rotulo: p.nome, cor: p.cor }))}
      relacionado={relacionado.data}
    />
  )
}

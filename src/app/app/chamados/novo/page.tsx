import type { Metadata } from "next"
import { Suspense } from "react"

import { CabecalhoPagina } from "@/components/cabecalho-pagina"
import { CarregandoTabela, ErroCarregar } from "@/components/tabela-estados"
import { contextoInterno } from "@/lib/contexto"
import { FormAberturaInterna } from "./formulario"

export const metadata: Metadata = { title: "Abrir chamado" }

export default function AbrirEmNome() {
  return (
    <>
      <CabecalhoPagina
        titulo="Abrir chamado em nome do cliente"
        descricao="Para pedidos recebidos por telefone, e-mail, WhatsApp ou pessoalmente."
      />
      <Suspense fallback={<CarregandoTabela linhas={6} />}>
        <Conteudo />
      </Suspense>
    </>
  )
}

async function Conteudo() {
  const { sessao, adm, atd } = await contextoInterno()
  const [clientes, produtos, categorias, prioridades, canais] = await Promise.all([
    adm
      .from("clientes")
      .select("id, nome, solicitantes(id, nome, ativo), cliente_produtos(produto_id)")
      .eq("ativo", true)
      .order("nome"),
    adm.from("produtos").select("id, nome").eq("ativo", true).order("nome"),
    atd.from("categorias").select("id, nome").eq("ativo", true).order("ordem"),
    atd.from("prioridades").select("id, nome, cor").eq("ativo", true).order("ordem"),
    atd.from("canais_origem").select("id, nome").eq("ativo", true).eq("portal", false).order("ordem"),
  ])
  if (clientes.error || produtos.error || categorias.error || prioridades.error || canais.error) {
    return <ErroCarregar oQue="o formulário" />
  }

  return (
    <FormAberturaInterna
      empresaId={sessao.empresaId}
      clientes={clientes.data.map((c) => ({
        id: c.id,
        nome: c.nome,
        solicitantes: c.solicitantes.filter((s) => s.ativo).map((s) => ({ id: s.id, nome: s.nome })),
        produtos: c.cliente_produtos.map((p) => p.produto_id),
      }))}
      produtos={produtos.data}
      categorias={categorias.data.map((c) => ({ valor: String(c.id), rotulo: c.nome }))}
      prioridades={prioridades.data.map((p) => ({ valor: String(p.id), rotulo: p.nome, cor: p.cor }))}
      canais={canais.data.map((c) => ({ valor: String(c.id), rotulo: c.nome }))}
    />
  )
}

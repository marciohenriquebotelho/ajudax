import type { Metadata } from "next"
import { Suspense } from "react"
import { Package } from "lucide-react"

import { BotaoExcluir } from "@/components/admin/botao-excluir"
import { CabecalhoPagina } from "@/components/cabecalho-pagina"
import { EstadoVazio } from "@/components/estado-vazio"
import { CarregandoTabela, ErroCarregar, MolduraTabela } from "@/components/tabela-estados"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { contextoAdmin } from "@/lib/contexto"
import { SELECT_SETOR, setoresParaOpcoes } from "@/lib/setores"
import { excluirProduto } from "./acoes"
import { FormProduto } from "./dialogos"

export const metadata: Metadata = { title: "Produtos" }

export default function Produtos() {
  return (
    <Suspense
      fallback={
        <>
          <CabecalhoPagina titulo="Produtos" />
          <CarregandoTabela />
        </>
      }
    >
      <ConteudoProdutos />
    </Suspense>
  )
}

async function ConteudoProdutos() {
  const { adm } = await contextoAdmin()
  const [produtos, setores] = await Promise.all([
    adm.from("produtos").select("id, nome, descricao, setor_id, ativo, cliente_produtos(count)").order("nome"),
    adm.from("setores").select(SELECT_SETOR),
  ])
  const listaSetores = setoresParaOpcoes(setores.data ?? [])

  return (
    <>
      <CabecalhoPagina
        titulo="Produtos"
        descricao="Sistemas que a empresa vende e o setor que atende cada um."
        acoes={<FormProduto setores={listaSetores} />}
      />
      {produtos.error ? (
        <ErroCarregar oQue="os produtos" />
      ) : !produtos.data.length ? (
        <EstadoVazio icone={Package} titulo="Nenhum produto cadastrado" descricao="Cadastre os sistemas que seus clientes usam." />
      ) : (
        <MolduraTabela>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Produto</TableHead>
                <TableHead>Setor responsável</TableHead>
                <TableHead>Clientes</TableHead>
                <TableHead>Situação</TableHead>
                <TableHead className="text-right">
                  <span className="sr-only">Ações</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {produtos.data.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="max-w-sm">
                    <p className="font-semibold">{p.nome}</p>
                    {p.descricao && <p className="truncate text-xs text-muted-foreground">{p.descricao}</p>}
                  </TableCell>
                  <TableCell className="text-muted-foreground">{(p.setor_id && listaSetores.find((s) => s.id === p.setor_id)?.nome) || "—"}</TableCell>
                  <TableCell className="text-muted-foreground">{p.cliente_produtos[0]?.count ?? 0}</TableCell>
                  <TableCell>
                    {p.ativo ? <Badge variant="sucesso">Ativo</Badge> : <Badge variant="neutra">Inativo</Badge>}
                  </TableCell>
                  <TableCell className="text-right">
                    <FormProduto produto={p} setores={listaSetores} />
                    <BotaoExcluir nome={p.nome} oQue="o produto" acao={excluirProduto.bind(null, p.id)} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </MolduraTabela>
      )}
    </>
  )
}

import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"
import { Tags } from "lucide-react"

import { BotaoExcluir } from "@/components/admin/botao-excluir"
import { CabecalhoPagina } from "@/components/cabecalho-pagina"
import { EstadoVazio } from "@/components/estado-vazio"
import { CarregandoTabela, ErroCarregar, MolduraTabela } from "@/components/tabela-estados"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { contextoAdmin } from "@/lib/contexto"
import { SELECT_SETOR, setoresParaOpcoes } from "@/lib/setores"
import { excluirCategoria } from "./acoes"
import { formatarDuracao } from "@/lib/sla"
import { FormCategoria } from "./dialogos"

export const metadata: Metadata = { title: "Categorias" }

export default function Categorias() {
  return (
    <Suspense
      fallback={
        <>
          <CabecalhoPagina titulo="Categorias" />
          <CarregandoTabela />
        </>
      }
    >
      <ConteudoCategorias />
    </Suspense>
  )
}

async function ConteudoCategorias() {
  const { adm, atd } = await contextoAdmin()
  const [categorias, setores, politica] = await Promise.all([
    atd.from("categorias").select("id, nome, setor_id, ordem, ativo").order("ordem").order("nome"),
    adm.from("setores").select(SELECT_SETOR),
    atd
      .from("politicas_sla")
      .select("id, nome, prazos_sla(categoria_id, primeira_resposta_min, resolucao_min)")
      .eq("padrao", true)
      .maybeSingle(),
  ])
  const listaSetores = setoresParaOpcoes(setores.data ?? [])
  const nomeSetor = new Map(listaSetores.map((s) => [s.id, s.nome]))
  const prazos = new Map((politica.data?.prazos_sla ?? []).map((p) => [p.categoria_id, p]))
  const proximaOrdem = Math.max(0, ...(categorias.data ?? []).map((c) => c.ordem)) + 10

  return (
    <>
      <CabecalhoPagina
        titulo="Categorias"
        descricao="Tipos de demanda. Os prazos de cada categoria ficam nas políticas de SLA."
        acoes={<FormCategoria setores={listaSetores} proximaOrdem={proximaOrdem} />}
      />
      {categorias.error ? (
        <ErroCarregar oQue="as categorias" />
      ) : !categorias.data.length ? (
        <EstadoVazio icone={Tags} titulo="Nenhuma categoria cadastrada" descricao="Sem categorias, os clientes não conseguem abrir chamados." />
      ) : (
        <MolduraTabela>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-16">Ordem</TableHead>
                <TableHead>Categoria</TableHead>
                <TableHead>Setor</TableHead>
                <TableHead>
                  Prazos ({politica.data?.nome ?? "política padrão"})
                </TableHead>
                <TableHead>Situação</TableHead>
                <TableHead className="text-right">
                  <span className="sr-only">Ações</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {categorias.data.map((c) => {
                const prazo = prazos.get(c.id)
                return (
                  <TableRow key={c.id}>
                    <TableCell className="text-muted-foreground tabular-nums">{c.ordem}</TableCell>
                    <TableCell className="font-semibold">{c.nome}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {c.setor_id ? nomeSetor.get(c.setor_id) : "—"}
                    </TableCell>
                    <TableCell>
                      {prazo ? (
                        <span className="text-sm">
                          1ª resposta {formatarDuracao(prazo.primeira_resposta_min)} · resolução{" "}
                          {formatarDuracao(prazo.resolucao_min)}
                        </span>
                      ) : (
                        <Link href="/app/admin/sla" className="text-sm font-medium text-destructive hover:underline">
                          Sem prazo definido
                        </Link>
                      )}
                    </TableCell>
                    <TableCell>
                      {c.ativo ? <Badge variant="sucesso">Ativa</Badge> : <Badge variant="neutra">Inativa</Badge>}
                    </TableCell>
                    <TableCell className="text-right">
                      <FormCategoria categoria={c} setores={listaSetores} />
                      <BotaoExcluir nome={c.nome} oQue="a categoria" acao={excluirCategoria.bind(null, c.id)} />
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </MolduraTabela>
      )}
    </>
  )
}

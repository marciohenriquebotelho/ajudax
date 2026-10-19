import type { Metadata } from "next"
import { Suspense } from "react"
import { Flag } from "lucide-react"

import { BotaoExcluir } from "@/components/admin/botao-excluir"
import { CabecalhoPagina } from "@/components/cabecalho-pagina"
import { EstadoVazio } from "@/components/estado-vazio"
import { PontoCor } from "@/components/formulario"
import { CarregandoTabela, ErroCarregar, MolduraTabela } from "@/components/tabela-estados"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { contextoAdmin } from "@/lib/contexto"
import { excluirPrioridade } from "./acoes"
import { FormPrioridade } from "./dialogos"

export const metadata: Metadata = { title: "Prioridades" }

export default function Prioridades() {
  return (
    <Suspense
      fallback={
        <>
          <CabecalhoPagina titulo="Prioridades" />
          <CarregandoTabela />
        </>
      }
    >
      <ConteudoPrioridades />
    </Suspense>
  )
}

async function ConteudoPrioridades() {
  const { atd } = await contextoAdmin()
  const { data, error } = await atd
    .from("prioridades")
    .select("id, nome, cor, ordem, padrao, ativo")
    .order("ordem")
    .order("nome")
  const proximaOrdem = Math.max(0, ...(data ?? []).map((p) => p.ordem)) + 10

  return (
    <>
      <CabecalhoPagina
        titulo="Prioridades"
        descricao="Ordem da fila: menor número = mais urgente. Prioridade não altera prazos de SLA."
        acoes={<FormPrioridade proximaOrdem={proximaOrdem} />}
      />
      {error ? (
        <ErroCarregar oQue="as prioridades" />
      ) : !data.length ? (
        <EstadoVazio icone={Flag} titulo="Nenhuma prioridade cadastrada" />
      ) : (
        <MolduraTabela>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-16">Ordem</TableHead>
                <TableHead>Prioridade</TableHead>
                <TableHead>Situação</TableHead>
                <TableHead className="text-right">
                  <span className="sr-only">Ações</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="text-muted-foreground tabular-nums">{p.ordem}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <PontoCor cor={p.cor} />
                      <span className="font-semibold">{p.nome}</span>
                      {p.padrao && <Badge variant="primaria">Padrão</Badge>}
                    </div>
                  </TableCell>
                  <TableCell>
                    {p.ativo ? <Badge variant="sucesso">Ativa</Badge> : <Badge variant="neutra">Inativa</Badge>}
                  </TableCell>
                  <TableCell className="text-right">
                    <FormPrioridade prioridade={p} />
                    <BotaoExcluir nome={p.nome} oQue="a prioridade" acao={excluirPrioridade.bind(null, p.id)} />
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

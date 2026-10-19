import type { Metadata } from "next"
import { Suspense } from "react"
import { ListChecks } from "lucide-react"

import { BotaoExcluir } from "@/components/admin/botao-excluir"
import { CabecalhoPagina } from "@/components/cabecalho-pagina"
import { EstadoVazio } from "@/components/estado-vazio"
import { PontoCor } from "@/components/formulario"
import { CarregandoTabela, ErroCarregar, MolduraTabela } from "@/components/tabela-estados"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { contextoAdmin } from "@/lib/contexto"
import { excluirStatus } from "./acoes"
import { FormStatus } from "./dialogos"

export const metadata: Metadata = { title: "Status" }

export default function StatusPagina() {
  return (
    <Suspense
      fallback={
        <>
          <CabecalhoPagina titulo="Status" />
          <CarregandoTabela />
        </>
      }
    >
      <ConteudoStatus />
    </Suspense>
  )
}

async function ConteudoStatus() {
  const { atd } = await contextoAdmin()
  const [status, comportamentos] = await Promise.all([
    atd.from("status").select("id, nome, comportamento, cor, ordem, padrao, ativo, chamados(count)").order("ordem").order("nome"),
    atd.from("comportamentos_status").select("codigo, nome, descricao").order("ordem"),
  ])
  const opcoes = (comportamentos.data ?? []).map((c) => ({ valor: c.codigo, rotulo: c.nome, descricao: c.descricao }))
  const nomeComportamento = new Map(opcoes.map((c) => [c.valor, c.rotulo]))
  const proximaOrdem = Math.max(0, ...(status.data ?? []).map((s) => s.ordem)) + 10

  return (
    <>
      <CabecalhoPagina
        titulo="Status"
        descricao="Crie quantos status quiser; cada um segue um dos comportamentos fixos do sistema."
        acoes={<FormStatus comportamentos={opcoes} proximaOrdem={proximaOrdem} />}
      />
      {status.error ? (
        <ErroCarregar oQue="os status" />
      ) : !status.data.length ? (
        <EstadoVazio icone={ListChecks} titulo="Nenhum status cadastrado" />
      ) : (
        <MolduraTabela>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-16">Ordem</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Comportamento</TableHead>
                <TableHead>Situação</TableHead>
                <TableHead className="text-right">
                  <span className="sr-only">Ações</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {status.data.map((s) => (
                <TableRow key={s.id}>
                  <TableCell className="text-muted-foreground tabular-nums">{s.ordem}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <PontoCor cor={s.cor} />
                      <span className="font-semibold">{s.nome}</span>
                      {s.padrao && <Badge variant="primaria">Padrão</Badge>}
                    </div>
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {nomeComportamento.get(s.comportamento) ?? s.comportamento}
                  </TableCell>
                  <TableCell>
                    {s.ativo ? <Badge variant="sucesso">Ativo</Badge> : <Badge variant="neutra">Inativo</Badge>}
                  </TableCell>
                  <TableCell className="text-right">
                    <FormStatus status={{ ...s, usado: (s.chamados[0]?.count ?? 0) > 0 }} comportamentos={opcoes} />
                    <BotaoExcluir nome={s.nome} oQue="o status" acao={excluirStatus.bind(null, s.id)} />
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

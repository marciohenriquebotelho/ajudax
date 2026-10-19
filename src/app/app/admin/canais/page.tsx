import type { Metadata } from "next"
import { Suspense } from "react"
import { Lock, Radio } from "lucide-react"

import { CabecalhoPagina } from "@/components/cabecalho-pagina"
import { EstadoVazio } from "@/components/estado-vazio"
import { CarregandoTabela, ErroCarregar, MolduraTabela } from "@/components/tabela-estados"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { contextoAdmin } from "@/lib/contexto"
import { ExcluirCanal, FormCanal } from "./dialogos"

export const metadata: Metadata = { title: "Canais de origem" }

export default function Canais() {
  return (
    <Suspense
      fallback={
        <>
          <CabecalhoPagina titulo="Canais de origem" />
          <CarregandoTabela />
        </>
      }
    >
      <ConteudoCanais />
    </Suspense>
  )
}

async function ConteudoCanais() {
  const { atd } = await contextoAdmin()
  const { data, error } = await atd
    .from("canais_origem")
    .select("id, nome, portal, ordem, ativo, chamados(count)")
    .order("ordem")
    .order("nome")
  const proximaOrdem = Math.max(0, ...(data ?? []).map((c) => c.ordem)) + 10

  return (
    <>
      <CabecalhoPagina
        titulo="Canais de origem"
        descricao="Por onde os chamados chegam. O Portal é fixo e usado nas aberturas pelo próprio cliente."
        acoes={<FormCanal proximaOrdem={proximaOrdem} />}
      />
      {error ? (
        <ErroCarregar oQue="os canais" />
      ) : !data.length ? (
        <EstadoVazio icone={Radio} titulo="Nenhum canal cadastrado" />
      ) : (
        <MolduraTabela>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-16">Ordem</TableHead>
                <TableHead>Canal</TableHead>
                <TableHead>Chamados</TableHead>
                <TableHead>Situação</TableHead>
                <TableHead className="text-right">
                  <span className="sr-only">Ações</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.map((c) => {
                const usos = c.chamados[0]?.count ?? 0
                return (
                  <TableRow key={c.id}>
                    <TableCell className="text-muted-foreground tabular-nums">{c.ordem}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold">{c.nome}</span>
                        {c.portal && (
                          <Badge variant="neutra">
                            <Lock />
                            Sistema
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-muted-foreground tabular-nums">{usos}</TableCell>
                    <TableCell>
                      {c.ativo ? <Badge variant="sucesso">Ativo</Badge> : <Badge variant="neutra">Inativo</Badge>}
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        <FormCanal canal={c} />
                        {!c.portal && usos === 0 && <ExcluirCanal canal={c} />}
                      </div>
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

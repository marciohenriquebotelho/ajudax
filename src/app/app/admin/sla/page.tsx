import type { Metadata } from "next"
import { Suspense } from "react"
import { Timer } from "lucide-react"

import { CabecalhoPagina } from "@/components/cabecalho-pagina"
import { EstadoVazio } from "@/components/estado-vazio"
import { CarregandoTabela, ErroCarregar, MolduraTabela } from "@/components/tabela-estados"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { contextoAdmin } from "@/lib/contexto"
import { EditarPrazos, ExcluirPolitica, FormPolitica } from "./dialogos"

export const metadata: Metadata = { title: "Políticas de SLA" }

export default function PoliticasSla() {
  return (
    <Suspense
      fallback={
        <>
          <CabecalhoPagina titulo="Políticas de SLA" />
          <CarregandoTabela />
        </>
      }
    >
      <ConteudoSla />
    </Suspense>
  )
}

async function ConteudoSla() {
  const { atd } = await contextoAdmin()
  const [politicas, categorias, bases] = await Promise.all([
    atd
      .from("politicas_sla")
      .select("id, nome, base_tempo, padrao, prazos_sla(categoria_id, primeira_resposta_min, resolucao_min), cliente_politica_sla(count)")
      .order("padrao", { ascending: false })
      .order("nome"),
    atd.from("categorias").select("id, nome, ativo").order("ordem").order("nome"),
    atd.from("bases_tempo_sla").select("codigo, nome, descricao").order("nome"),
  ])
  const opcoesBase = (bases.data ?? []).map((b) => ({ valor: b.codigo, rotulo: b.nome, descricao: b.descricao }))
  const nomeBase = new Map(opcoesBase.map((b) => [b.valor, b.rotulo]))

  const cabecalho = (
    <CabecalhoPagina
      titulo="Políticas de SLA"
      descricao="Prazos de 1ª resposta e resolução por categoria. A prioridade não altera prazos."
      acoes={<FormPolitica bases={opcoesBase} />}
    />
  )
  if (politicas.error || categorias.error) {
    return (
      <>
        {cabecalho}
        <ErroCarregar oQue="as políticas" />
      </>
    )
  }
  if (!politicas.data.length) {
    return (
      <>
        {cabecalho}
        <EstadoVazio icone={Timer} titulo="Nenhuma política cadastrada" />
      </>
    )
  }

  const padrao = politicas.data.find((p) => p.padrao)
  const prazosPadrao = new Map((padrao?.prazos_sla ?? []).map((p) => [p.categoria_id, p]))
  const ativas = categorias.data.filter((c) => c.ativo)

  return (
    <>
      {cabecalho}
      <MolduraTabela>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Política</TableHead>
              <TableHead>Base de tempo</TableHead>
              <TableHead>Categorias com prazo</TableHead>
              <TableHead>Clientes</TableHead>
              <TableHead className="text-right">
                <span className="sr-only">Ações</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {politicas.data.map((p) => {
              const prazos = new Map(p.prazos_sla.map((x) => [x.categoria_id, x]))
              const cobertas = ativas.filter((c) => prazos.has(c.id)).length
              const faltando = p.padrao && cobertas < ativas.length
              const politica = { id: p.id, nome: p.nome, base_tempo: p.base_tempo, padrao: p.padrao }
              return (
                <TableRow key={p.id}>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold">{p.nome}</span>
                      {p.padrao && <Badge variant="primaria">Padrão</Badge>}
                    </div>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{nomeBase.get(p.base_tempo) ?? p.base_tempo}</TableCell>
                  <TableCell>
                    <span className={faltando ? "font-medium text-destructive" : "text-muted-foreground"}>
                      {cobertas} de {ativas.length}
                    </span>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{p.cliente_politica_sla[0]?.count ?? 0}</TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      <EditarPrazos
                        politica={politica}
                        categorias={categorias.data.map((c) => ({
                          id: c.id,
                          nome: c.nome,
                          ativo: c.ativo,
                          primeira_resposta_min: prazos.get(c.id)?.primeira_resposta_min ?? null,
                          resolucao_min: prazos.get(c.id)?.resolucao_min ?? null,
                          herdado: prazosPadrao.get(c.id) ?? null,
                        }))}
                      />
                      <FormPolitica politica={politica} bases={opcoesBase} />
                      {!p.padrao && <ExcluirPolitica politica={politica} />}
                    </div>
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </MolduraTabela>
    </>
  )
}

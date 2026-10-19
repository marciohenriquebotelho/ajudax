import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Suspense } from "react"
import { ArrowLeft, Users } from "lucide-react"

import { CabecalhoPagina } from "@/components/cabecalho-pagina"
import { EstadoVazio } from "@/components/estado-vazio"
import { CarregandoTabela, MolduraTabela } from "@/components/tabela-estados"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { contextoAdmin } from "@/lib/contexto"
import { formatarDocumento } from "@/lib/documento"
import { DadosCliente } from "../formulario-cliente"
import {
  ConvidarSolicitante,
  EditarSolicitante,
  PoliticaCliente,
  ProdutosContratados,
  ReenviarConviteSolicitante,
} from "./abas"

export const metadata: Metadata = { title: "Cliente" }

export default function DetalheCliente({ params }: PageProps<"/app/admin/clientes/[id]">) {
  return (
    <>
      <Link
        href="/app/admin/clientes"
        className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        Clientes
      </Link>
      <Suspense fallback={<CarregandoTabela linhas={6} />}>
        <ConteudoCliente params={params} />
      </Suspense>
    </>
  )
}

async function ConteudoCliente({ params }: { params: PageProps<"/app/admin/clientes/[id]">["params"] }) {
  const { id: idParam } = await params
  const id = Number(idParam)
  if (!Number.isSafeInteger(id) || id <= 0) notFound()

  const { adm, atd } = await contextoAdmin()
  const [cliente, solicitantes, produtos, contratados, politicas, vinculo, convites] = await Promise.all([
    adm.from("clientes").select("id, nome, documento, email, telefone, ativo").eq("id", id).maybeSingle(),
    adm
      .from("solicitantes")
      .select("id, user_id, nome, email, telefone, gerente, ativo")
      .eq("cliente_id", id)
      .order("ativo", { ascending: false })
      .order("nome"),
    adm.from("produtos").select("id, nome, ativo").order("nome"),
    adm.from("cliente_produtos").select("produto_id").eq("cliente_id", id),
    atd.from("politicas_sla").select("id, nome, padrao").order("nome"),
    atd.from("cliente_politica_sla").select("politica_sla_id").eq("cliente_id", id).maybeSingle(),
    adm.rpc("situacao_convites"),
  ])
  if (cliente.error) throw new Error(cliente.error.message)
  if (!cliente.data) notFound()

  const c = cliente.data
  const pendentes = new Set((convites.data ?? []).filter((x) => x.convite_pendente).map((x) => x.user_id))
  const listaSolicitantes = solicitantes.data ?? []
  const listaPoliticas = politicas.data ?? []

  return (
    <>
      <CabecalhoPagina
        titulo={c.nome}
        descricao={[formatarDocumento(c.documento), c.email, c.telefone].filter(Boolean).join(" · ") || undefined}
        selo={c.ativo ? <Badge variant="sucesso">Ativo</Badge> : <Badge variant="neutra">Inativo</Badge>}
      />

      <Tabs defaultValue="dados" className="gap-4">
        <TabsList className="w-full justify-start overflow-x-auto sm:w-fit">
          <TabsTrigger value="dados">Dados</TabsTrigger>
          <TabsTrigger value="solicitantes">Solicitantes ({listaSolicitantes.length})</TabsTrigger>
          <TabsTrigger value="produtos">Produtos ({contratados.data?.length ?? 0})</TabsTrigger>
          <TabsTrigger value="sla">Política de SLA</TabsTrigger>
        </TabsList>

        <TabsContent value="dados">
          <Card>
            <CardContent>
              <DadosCliente cliente={c} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="solicitantes" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">
              Funcionários do cliente que abrem chamados pelo portal.
              {!c.ativo && " Ative o cliente para convidar."}
            </p>
            <ConvidarSolicitante clienteId={c.id} desabilitado={!c.ativo} />
          </div>
          {solicitantes.error ? (
            <EstadoVazio titulo="Não foi possível carregar os solicitantes" />
          ) : listaSolicitantes.length === 0 ? (
            <EstadoVazio icone={Users} titulo="Nenhum solicitante" descricao="Convide quem vai abrir chamados por este cliente." />
          ) : (
            <MolduraTabela>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nome</TableHead>
                    <TableHead>Telefone</TableHead>
                    <TableHead>Situação</TableHead>
                    <TableHead className="text-right">
                      <span className="sr-only">Ações</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {listaSolicitantes.map((s) => {
                    const pendente = pendentes.has(s.user_id)
                    return (
                      <TableRow key={s.id} className={s.ativo ? undefined : "opacity-60"}>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <span className="font-semibold">{s.nome}</span>
                            {s.gerente && <Badge variant="terciaria">Gerente</Badge>}
                          </div>
                          <p className="text-xs text-muted-foreground">{s.email}</p>
                        </TableCell>
                        <TableCell className="text-muted-foreground">{s.telefone ?? "—"}</TableCell>
                        <TableCell>
                          {!s.ativo ? (
                            <Badge variant="neutra">Inativo</Badge>
                          ) : pendente ? (
                            <Badge variant="alerta">Convite pendente</Badge>
                          ) : (
                            <Badge variant="sucesso">Ativo</Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="flex justify-end gap-1">
                            {s.ativo && pendente && <ReenviarConviteSolicitante email={s.email} />}
                            <EditarSolicitante
                              solicitante={{
                                id: s.id,
                                nome: s.nome,
                                email: s.email,
                                telefone: s.telefone,
                                gerente: s.gerente,
                                ativo: s.ativo,
                              }}
                            />
                          </div>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </MolduraTabela>
          )}
        </TabsContent>

        <TabsContent value="produtos">
          <Card>
            <CardContent>
              <ProdutosContratados
                clienteId={c.id}
                produtos={produtos.data ?? []}
                contratados={(contratados.data ?? []).map((p) => p.produto_id)}
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="sla">
          <Card>
            <CardContent>
              <PoliticaCliente
                clienteId={c.id}
                atual={vinculo.data?.politica_sla_id ?? null}
                padraoNome={listaPoliticas.find((p) => p.padrao)?.nome}
                politicas={listaPoliticas.filter((p) => !p.padrao).map((p) => ({ valor: String(p.id), rotulo: p.nome }))}
              />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </>
  )
}

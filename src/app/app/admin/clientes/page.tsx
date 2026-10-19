import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"
import { Building2, ChevronRight, Search } from "lucide-react"

import { CabecalhoPagina } from "@/components/cabecalho-pagina"
import { EstadoVazio } from "@/components/estado-vazio"
import { CarregandoTabela, ErroCarregar, MolduraTabela } from "@/components/tabela-estados"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { contextoAdmin } from "@/lib/contexto"
import { formatarDocumento, somenteDigitos } from "@/lib/documento"
import { NovoCliente } from "./formulario-cliente"

export const metadata: Metadata = { title: "Clientes" }

export default function Clientes({ searchParams }: PageProps<"/app/admin/clientes">) {
  return (
    <>
      <CabecalhoPagina
        titulo="Clientes"
        descricao="Organizações atendidas, seus solicitantes, produtos contratados e SLA."
        acoes={<NovoCliente />}
      />
      <Suspense fallback={<CarregandoTabela />}>
        <ListaClientes searchParams={searchParams} />
      </Suspense>
    </>
  )
}

async function ListaClientes({ searchParams }: { searchParams: PageProps<"/app/admin/clientes">["searchParams"] }) {
  const { busca: buscaParam } = await searchParams
  const busca = (typeof buscaParam === "string" ? buscaParam : "").trim()
  const { adm } = await contextoAdmin()

  let consulta = adm
    .from("clientes")
    .select("id, nome, documento, email, telefone, ativo, solicitantes(count), cliente_produtos(count)")
    .order("ativo", { ascending: false })
    .order("nome")
    .limit(200)
  if (busca) {
    // Filtro de interface (o RLS já restringe à empresa). Escapa curingas do ilike.
    const termo = busca.replace(/[%_,()]/g, " ")
    const digitos = somenteDigitos(busca)
    consulta = consulta.or(
      [`nome.ilike.%${termo}%`, `email.ilike.%${termo}%`, digitos && `documento.ilike.%${digitos}%`]
        .filter(Boolean)
        .join(",")
    )
  }
  const { data, error } = await consulta

  return (
    <div className="space-y-4">
      <form className="flex max-w-md gap-2" role="search">
        <Input name="busca" defaultValue={busca} placeholder="Buscar por nome, e-mail ou documento" aria-label="Buscar clientes" />
        <Button type="submit" variant="outline">
          <Search />
          Buscar
        </Button>
      </form>

      {error ? (
        <ErroCarregar oQue="os clientes" />
      ) : !data.length ? (
        <EstadoVazio
          icone={Building2}
          titulo={busca ? "Nenhum cliente encontrado" : "Nenhum cliente cadastrado"}
          descricao={busca ? `Nada encontrado para "${busca}".` : "Cadastre o primeiro cliente para liberar o portal."}
        />
      ) : (
        <MolduraTabela>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Cliente</TableHead>
                <TableHead>Contato</TableHead>
                <TableHead>Solicitantes</TableHead>
                <TableHead>Produtos</TableHead>
                <TableHead>Situação</TableHead>
                <TableHead className="w-10">
                  <span className="sr-only">Abrir</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.map((c) => (
                <TableRow key={c.id} className="relative">
                  <TableCell>
                    <Link
                      href={`/app/admin/clientes/${c.id}`}
                      className="font-semibold after:absolute after:inset-0 hover:underline"
                    >
                      {c.nome}
                    </Link>
                    {c.documento && <p className="text-xs text-muted-foreground">{formatarDocumento(c.documento)}</p>}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    <p>{c.email ?? "—"}</p>
                    {c.telefone && <p>{c.telefone}</p>}
                  </TableCell>
                  <TableCell className="tabular-nums">{c.solicitantes[0]?.count ?? 0}</TableCell>
                  <TableCell className="tabular-nums">{c.cliente_produtos[0]?.count ?? 0}</TableCell>
                  <TableCell>
                    {c.ativo ? <Badge variant="sucesso">Ativo</Badge> : <Badge variant="neutra">Inativo</Badge>}
                  </TableCell>
                  <TableCell>
                    <ChevronRight className="size-4 text-muted-foreground" />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </MolduraTabela>
      )}
    </div>
  )
}

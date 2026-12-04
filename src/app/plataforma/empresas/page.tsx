import type { Metadata } from "next"
import { Suspense } from "react"
import Link from "next/link"
import { Building2, TriangleAlert, Users } from "lucide-react"

import { CabecalhoPagina } from "@/components/cabecalho-pagina"
import { EstadoVazio } from "@/components/estado-vazio"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { criarClienteServidor } from "@/lib/supabase/server"
import { BotaoAcessarEmpresa } from "../botao-acessar"
import { ConvidarAdministrador, EditarEmpresa, NovaEmpresa } from "./dialogos"

export const metadata: Metadata = { title: "Empresas" }

// O super admin não pertence a uma empresa: datas no fuso padrão da plataforma.
const formatoData = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short",
  timeZone: "America/Sao_Paulo",
})

export default function Empresas() {
  return (
    <>
      <CabecalhoPagina
        titulo="Empresas"
        descricao="Software houses que usam o Ajudax e seus administradores."
        acoes={<NovaEmpresa />}
      />
      <Suspense fallback={<Skeleton className="h-72 w-full rounded-xl" />}>
        <ListaEmpresas />
      </Suspense>
    </>
  )
}

async function ListaEmpresas() {
  const supabase = await criarClienteServidor()
  const { data: empresas, error } = await supabase.schema("administracao").rpc("empresas_plataforma")

  if (error) {
    return (
      <EstadoVazio
        icone={TriangleAlert}
        titulo="Não foi possível carregar as empresas"
        descricao={error.message}
      />
    )
  }
  if (!empresas.length) {
    return (
      <EstadoVazio
        icone={Building2}
        titulo="Nenhuma empresa cadastrada"
        descricao="Cadastre a primeira software house e convide o administrador dela."
      />
    )
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-border/70 bg-card">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Empresa</TableHead>
            <TableHead>Prefixo</TableHead>
            <TableHead>Administrador</TableHead>
            <TableHead>Situação</TableHead>
            <TableHead>Criada em</TableHead>
            <TableHead className="text-right">
              <span className="sr-only">Ações</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {empresas.map((e) => (
            <TableRow key={e.id}>
              <TableCell>
                <Link href={`/plataforma/empresas/${e.slug}`} className="font-semibold hover:underline">
                  {e.nome}
                </Link>
                <p className="text-xs text-muted-foreground">{e.slug}</p>
              </TableCell>
              <TableCell className="font-mono text-xs">{e.prefixo_protocolo}</TableCell>
              <TableCell>
                <SituacaoAdministrador
                  total={e.administradores}
                  pendentes={e.administradores_pendentes}
                />
              </TableCell>
              <TableCell>
                {e.ativo ? (
                  <Badge variant="sucesso">Ativa</Badge>
                ) : (
                  <Badge variant="neutra">Inativa</Badge>
                )}
              </TableCell>
              <TableCell className="text-muted-foreground">
                {formatoData.format(new Date(e.criado_em))}
              </TableCell>
              <TableCell>
                <div className="flex justify-end gap-1">
                  {e.administradores === 0 && (
                    <ConvidarAdministrador empresa={{ id: e.id, nome: e.nome }} />
                  )}
                  {e.ativo && e.administradores > 0 && (
                    <BotaoAcessarEmpresa empresa={{ id: e.id, nome: e.nome }} />
                  )}
                  <Button variant="ghost" size="sm" asChild>
                    <Link href={`/plataforma/empresas/${e.slug}`}>
                      <Users />
                      Usuários
                    </Link>
                  </Button>
                  <EditarEmpresa
                    empresa={{
                      id: e.id,
                      nome: e.nome,
                      slug: e.slug,
                      prefixo: e.prefixo_protocolo,
                      ativo: e.ativo,
                    }}
                  />
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

function SituacaoAdministrador({ total, pendentes }: { total: number; pendentes: number }) {
  if (total === 0) return <Badge variant="perigo">Sem administrador</Badge>
  if (pendentes === total) return <Badge variant="alerta">Convite pendente</Badge>
  return (
    <span className="text-sm">
      {total} {total === 1 ? "ativo" : "ativos"}
    </span>
  )
}

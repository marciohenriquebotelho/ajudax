import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"
import { Car } from "lucide-react"

import { BotaoExcluir } from "@/components/admin/botao-excluir"
import { CabecalhoPagina } from "@/components/cabecalho-pagina"
import { EstadoVazio } from "@/components/estado-vazio"
import { CarregandoTabela, ErroCarregar, MolduraTabela } from "@/components/tabela-estados"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { contextoInterno } from "@/lib/contexto"
import { rotuloStatusVeiculo, varianteStatusVeiculo } from "@/lib/frota"
import { AbasFrota } from "./abas"
import { excluirVeiculo } from "./acoes"
import { FormVeiculo } from "./dialogos"

export const metadata: Metadata = { title: "Frota" }

export default function Frota() {
  return (
    <>
      <CabecalhoPagina titulo="Frota" acoes={<FormVeiculo />} />
      <AbasFrota />
      <Suspense fallback={<CarregandoTabela />}>
        <ConteudoFrota />
      </Suspense>
    </>
  )
}

async function ConteudoFrota() {
  const { frt } = await contextoInterno()
  const veiculos = await frt
    .from("veiculos")
    .select(
      "id, placa, modelo, marca, ano, cor, renavam, proprio, ativo, tipo, chassi, km_atual, valor_custo, rastreador_url, observacoes, status, vistorias(tipo)"
    )
    .order("ativo", { ascending: false })
    .order("placa")

  if (veiculos.error) return <ErroCarregar oQue="os veículos" />
  if (!veiculos.data.length) {
    return <EstadoVazio icone={Car} titulo="Nenhum veículo cadastrado" />
  }

  return (
    <MolduraTabela>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Veículo</TableHead>
            <TableHead>Tipo</TableHead>
            <TableHead>Ano</TableHead>
            <TableHead>Trâmite inicial</TableHead>
            <TableHead>Vistorias</TableHead>
            <TableHead>Situação</TableHead>
            <TableHead className="text-right">
              <span className="sr-only">Ações</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {veiculos.data.map(({ vistorias, ...v }) => {
            const viagens = vistorias.filter((x) => x.tipo === "viagem").length
            const temInicial = vistorias.some((x) => x.tipo === "inicial")
            return (
              <TableRow key={v.id}>
                <TableCell className="max-w-sm">
                  <Link href={`/app/frota/veiculos/${encodeURIComponent(v.placa)}`} className="font-semibold text-primary hover:underline">
                    {v.placa}
                  </Link>
                  <p className="truncate text-xs text-muted-foreground">
                    {[v.modelo, v.marca, v.cor].filter(Boolean).join(" · ")}
                  </p>
                </TableCell>
                <TableCell className="text-muted-foreground">{v.proprio ? "Próprio" : "Alugado"}</TableCell>
                <TableCell className="text-muted-foreground">{v.ano ?? "—"}</TableCell>
                <TableCell>
                  {!v.proprio ? (
                    <span className="text-muted-foreground">—</span>
                  ) : temInicial ? (
                    <Badge variant="sucesso">Registrado</Badge>
                  ) : (
                    <Badge variant="alerta">Pendente</Badge>
                  )}
                </TableCell>
                <TableCell className="text-muted-foreground">{v.proprio ? viagens : "—"}</TableCell>
                <TableCell className="space-x-1 whitespace-nowrap">
                  <Badge variant={varianteStatusVeiculo(v.status)}>{rotuloStatusVeiculo(v.status)}</Badge>
                  {!v.ativo && <Badge variant="neutra">Inativo</Badge>}
                </TableCell>
                <TableCell className="text-right whitespace-nowrap">
                  <FormVeiculo veiculo={v} />
                  <BotaoExcluir nome={v.placa} oQue="o veículo" acao={excluirVeiculo.bind(null, v.id)} />
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </MolduraTabela>
  )
}

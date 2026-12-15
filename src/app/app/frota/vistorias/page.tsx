import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"
import { ClipboardCheck, Plus } from "lucide-react"

import { CabecalhoPagina } from "@/components/cabecalho-pagina"
import { EstadoVazio } from "@/components/estado-vazio"
import { CarregandoTabela, ErroCarregar, MolduraTabela } from "@/components/tabela-estados"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { contextoInterno, obterFuso } from "@/lib/contexto"
import { formatarKm, kmRodados } from "@/lib/frota"
import { formatarDataHora } from "@/lib/sla"
import { AbasFrota } from "../abas"

export const metadata: Metadata = { title: "Vistorias" }

export default function ListaVistorias() {
  return (
    <>
      <CabecalhoPagina
        titulo="Frota"
        acoes={
          <Button asChild>
            <Link href="/app/frota/vistorias/nova">
              <Plus />
              Nova vistoria
            </Link>
          </Button>
        }
      />
      <AbasFrota />
      <Suspense fallback={<CarregandoTabela linhas={8} />}>
        <Conteudo />
      </Suspense>
    </>
  )
}

async function Conteudo() {
  const { adm, atd, frt } = await contextoInterno()
  const fuso = await obterFuso()
  const { data, error } = await frt
    .from("vistorias")
    .select(
      "id, retirada_em, devolvido_em, municipio_visitado, motorista_id, chamado_id, odometro_inicial, odometro_final, " +
        "veiculos(placa, modelo), vistoria_avaliacoes(situacao)"
    )
    .eq("tipo", "viagem")
    .order("retirada_em", { ascending: false, nullsFirst: false })
    .order("id", { ascending: false })
    .limit(200)
  if (error) return <ErroCarregar oQue="as vistorias" />

  const linhas = data as unknown as {
    id: number
    retirada_em: string | null
    devolvido_em: string | null
    municipio_visitado: string | null
    motorista_id: number | null
    chamado_id: number | null
    odometro_inicial: number | null
    odometro_final: number | null
    veiculos: { placa: string; modelo: string } | null
    vistoria_avaliacoes: { situacao: string }[]
  }[]
  if (!linhas.length) return <EstadoVazio icone={ClipboardCheck} titulo="Nenhuma vistoria registrada" />

  const ids = (f: (l: (typeof linhas)[number]) => number | null) => [...new Set(linhas.map(f).filter((x): x is number => x != null))]
  const [motoristas, chamados] = await Promise.all([
    adm.from("usuarios_internos").select("id, nome").in("id", ids((l) => l.motorista_id).concat(0)),
    atd.from("chamados").select("id, numero").in("id", ids((l) => l.chamado_id).concat(0)),
  ])
  const nomeMotorista = new Map((motoristas.data ?? []).map((m) => [m.id, m.nome]))
  const numeroChamado = new Map((chamados.data ?? []).map((c) => [c.id, c.numero]))

  return (
    <MolduraTabela>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Retirada</TableHead>
            <TableHead>Veículo</TableHead>
            <TableHead>Motorista</TableHead>
            <TableHead>Município</TableHead>
            <TableHead>Chamado</TableHead>
            <TableHead>Percorrido</TableHead>
            <TableHead>Checklist</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {linhas.map((l) => {
            const alterados = l.vistoria_avaliacoes.filter((a) => a.situacao === "alterado").length
            const numero = l.chamado_id ? numeroChamado.get(l.chamado_id) : undefined
            return (
              <TableRow key={l.id}>
                <TableCell className="whitespace-nowrap">
                  <Link href={`/app/frota/vistorias/${l.id}`} className="font-semibold text-primary hover:underline">
                    {formatarDataHora(l.retirada_em, fuso)}
                  </Link>
                </TableCell>
                <TableCell>
                  <p className="font-semibold">{l.veiculos?.placa ?? "—"}</p>
                  <p className="truncate text-xs text-muted-foreground">{l.veiculos?.modelo}</p>
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {l.motorista_id ? (nomeMotorista.get(l.motorista_id) ?? "—") : "—"}
                </TableCell>
                <TableCell className="text-muted-foreground">{l.municipio_visitado ?? "—"}</TableCell>
                <TableCell>
                  {numero ? (
                    <Link href={`/app/chamados/${numero}`} className="text-primary hover:underline">
                      {numero}
                    </Link>
                  ) : (
                    <span className="text-muted-foreground">—</span>
                  )}
                </TableCell>
                <TableCell className="whitespace-nowrap text-muted-foreground">
                  {formatarKm(kmRodados(l.odometro_inicial, l.odometro_final))}
                </TableCell>
                <TableCell>
                  {alterados ? (
                    <Badge variant="perigo">{alterados === 1 ? "1 alterado" : `${alterados} alterados`}</Badge>
                  ) : (
                    <Badge variant="sucesso">Regular</Badge>
                  )}
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </MolduraTabela>
  )
}

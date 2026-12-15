import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Suspense } from "react"
import { ArrowLeft, ClipboardCheck, Plus } from "lucide-react"

import { CabecalhoPagina } from "@/components/cabecalho-pagina"
import { EstadoVazio } from "@/components/estado-vazio"
import { CarregandoTabela, MolduraTabela } from "@/components/tabela-estados"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { contextoInterno, obterFuso } from "@/lib/contexto"
import { formatarKm, kmRodados } from "@/lib/frota"
import { formatarDataHora } from "@/lib/sla"
import { FormVeiculo } from "../../dialogos"
import { assinarFotos } from "../../vistorias/dados"

export async function generateMetadata({ params }: PageProps<"/app/frota/veiculos/[placa]">): Promise<Metadata> {
  const { placa } = await params
  return { title: decodeURIComponent(placa).toUpperCase() }
}

export default function DetalheVeiculo({ params }: PageProps<"/app/frota/veiculos/[placa]">) {
  return (
    <>
      <Link
        href="/app/frota"
        className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        Frota
      </Link>
      <Suspense fallback={<CarregandoTabela linhas={8} />}>
        <Conteudo params={params} />
      </Suspense>
    </>
  )
}

async function Conteudo({ params }: { params: PageProps<"/app/frota/veiculos/[placa]">["params"] }) {
  const placa = decodeURIComponent((await params).placa).toUpperCase()
  const { supabase, adm, frt } = await contextoInterno()
  const fuso = await obterFuso()

  const { data: veiculo, error } = await frt
    .from("veiculos")
    .select("id, placa, modelo, marca, ano, cor, renavam, proprio, ativo")
    .eq("placa", placa)
    .maybeSingle()
  if (error) throw new Error(error.message)
  if (!veiculo) notFound()

  const { data: vistorias } = await frt
    .from("vistorias")
    .select(
      "id, tipo, retirada_em, analise_em, criado_em, municipio_visitado, motorista_id, gestor_id, odometro_inicial, odometro_final, " +
        "vistoria_avaliacoes(situacao), anexos(id, caminho, nome_arquivo)"
    )
    .eq("veiculo_id", veiculo.id)
    .order("retirada_em", { ascending: false, nullsFirst: false })
    .order("id", { ascending: false })
  const lista = (vistorias ?? []) as unknown as {
    id: number
    tipo: string
    retirada_em: string | null
    analise_em: string | null
    criado_em: string
    municipio_visitado: string | null
    motorista_id: number | null
    gestor_id: number | null
    odometro_inicial: number | null
    odometro_final: number | null
    vistoria_avaliacoes: { situacao: string }[]
    anexos: { id: number; caminho: string; nome_arquivo: string }[]
  }[]
  const inicial = lista.find((v) => v.tipo === "inicial")
  const viagens = lista.filter((v) => v.tipo === "viagem")

  const idsPessoas = [...new Set(lista.flatMap((v) => [v.motorista_id, v.gestor_id]).filter((x): x is number => x != null))]
  const [pessoas, fotosIniciais] = await Promise.all([
    adm.from("usuarios_internos").select("id, nome").in("id", idsPessoas.concat(0)),
    assinarFotos(supabase, inicial?.anexos ?? []),
  ])
  const nome = new Map((pessoas.data ?? []).map((p) => [p.id, p.nome]))
  const alterados = (v: { vistoria_avaliacoes: { situacao: string }[] }) =>
    v.vistoria_avaliacoes.filter((a) => a.situacao === "alterado").length
  const novaVistoria = `/app/frota/vistorias/nova?veiculo=${encodeURIComponent(veiculo.placa)}`

  return (
    <>
      <CabecalhoPagina
        titulo={veiculo.placa}
        descricao={[veiculo.modelo, veiculo.marca, veiculo.cor, veiculo.ano].filter(Boolean).join(" · ")}
        selo={
          <>
            <Badge variant="outline">{veiculo.proprio ? "Próprio" : "Alugado"}</Badge>
            {veiculo.ativo ? <Badge variant="sucesso">Ativo</Badge> : <Badge variant="neutra">Inativo</Badge>}
          </>
        }
        acoes={
          <>
            <FormVeiculo veiculo={veiculo} rotulo="Editar" />
            {veiculo.proprio && veiculo.ativo && (
              <Button asChild>
                <Link href={novaVistoria}>
                  <Plus />
                  Nova vistoria
                </Link>
              </Button>
            )}
          </>
        }
      />

      {veiculo.proprio && (
        <Card className="gap-3">
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <CardTitle className="text-sm tracking-wide uppercase">Trâmite inicial</CardTitle>
            {inicial ? (
              <Button variant="outline" size="sm" asChild>
                <Link href={`/app/frota/vistorias/${inicial.id}`}>Ver registro</Link>
              </Button>
            ) : (
              <Button size="sm" asChild>
                <Link href={`/app/frota/vistorias/nova?tipo=inicial&veiculo=${encodeURIComponent(veiculo.placa)}`}>
                  <Plus />
                  Registrar
                </Link>
              </Button>
            )}
          </CardHeader>
          <CardContent>
            {inicial ? (
              <div className="grid gap-3">
                <dl className="grid gap-4 text-sm sm:grid-cols-4">
                  <Item rotulo="Data">{formatarDataHora(inicial.analise_em ?? inicial.criado_em, fuso)}</Item>
                  <Item rotulo="Responsável">{inicial.gestor_id ? (nome.get(inicial.gestor_id) ?? "—") : "—"}</Item>
                  <Item rotulo="Odômetro">{formatarKm(inicial.odometro_inicial)}</Item>
                  <Item rotulo="Checklist">
                    {alterados(inicial) ? (
                      <Badge variant="perigo">{alterados(inicial)} alterado(s)</Badge>
                    ) : (
                      <Badge variant="sucesso">Regular</Badge>
                    )}
                  </Item>
                </dl>
                {fotosIniciais.length > 0 && (
                  <ul className="flex flex-wrap gap-3">
                    {fotosIniciais.map((f) => (
                      <li key={f.id}>
                        {f.url && (
                          <a href={f.url} target="_blank" rel="noreferrer" title={f.nome}>
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={f.url} alt={f.nome} className="size-20 rounded-lg border object-cover hover:opacity-90" />
                          </a>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">Não registrado.</p>
            )}
          </CardContent>
        </Card>
      )}

      {veiculo.proprio &&
        (viagens.length ? (
          <MolduraTabela>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Retirada</TableHead>
                  <TableHead>Motorista</TableHead>
                  <TableHead>Município</TableHead>
                  <TableHead>Percorrido</TableHead>
                  <TableHead>Checklist</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {viagens.map((v) => (
                  <TableRow key={v.id}>
                    <TableCell className="whitespace-nowrap">
                      <Link href={`/app/frota/vistorias/${v.id}`} className="font-semibold text-primary hover:underline">
                        {formatarDataHora(v.retirada_em, fuso)}
                      </Link>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {v.motorista_id ? (nome.get(v.motorista_id) ?? "—") : "—"}
                    </TableCell>
                    <TableCell className="text-muted-foreground">{v.municipio_visitado ?? "—"}</TableCell>
                    <TableCell className="whitespace-nowrap text-muted-foreground">
                      {formatarKm(kmRodados(v.odometro_inicial, v.odometro_final))}
                    </TableCell>
                    <TableCell>
                      {alterados(v) ? (
                        <Badge variant="perigo">{alterados(v)} alterado(s)</Badge>
                      ) : (
                        <Badge variant="sucesso">Regular</Badge>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </MolduraTabela>
        ) : (
          <EstadoVazio icone={ClipboardCheck} titulo="Nenhuma vistoria de viagem" />
        ))}
    </>
  )
}

function Item({ rotulo, children }: { rotulo: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{rotulo}</dt>
      <dd className="mt-0.5">{children}</dd>
    </div>
  )
}

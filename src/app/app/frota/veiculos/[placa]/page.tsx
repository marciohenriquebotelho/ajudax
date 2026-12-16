import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Suspense } from "react"
import { ArrowLeft, ClipboardCheck, Plus, ReceiptText, Wrench } from "lucide-react"

import { BotaoExcluir } from "@/components/admin/botao-excluir"
import { CabecalhoPagina } from "@/components/cabecalho-pagina"
import { EstadoVazio } from "@/components/estado-vazio"
import { CarregandoTabela, MolduraTabela } from "@/components/tabela-estados"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { contextoInterno, obterFuso } from "@/lib/contexto"
import {
  formatarData,
  formatarKm,
  formatarMoeda,
  kmRodados,
  rotuloSituacaoMulta,
  rotuloStatusVeiculo,
  rotuloTipoManutencao,
  rotuloTipoVeiculo,
  varianteSituacaoMulta,
  varianteStatusVeiculo,
} from "@/lib/frota"
import { formatarDataHora } from "@/lib/sla"
import { excluirManutencao, excluirMulta } from "../../acoes"
import { FormVeiculo } from "../../dialogos"
import { FormManutencao, FormMulta } from "../../registros"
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
  const { sessao, supabase, adm, frt } = await contextoInterno()
  const fuso = await obterFuso()

  const { data: veiculo, error } = await frt
    .from("veiculos")
    .select(
      "id, placa, modelo, marca, ano, cor, renavam, proprio, ativo, tipo, chassi, km_atual, valor_custo, rastreador_url, observacoes, status, foto_caminho"
    )
    .eq("placa", placa)
    .maybeSingle()
  if (error) throw new Error(error.message)
  if (!veiculo) notFound()

  const { data: vistorias } = await frt
    .from("vistorias")
    .select(
      "id, tipo, retirada_em, devolvido_em, analise_em, criado_em, motorista_id, gestor_id, odometro_inicial, odometro_final, " +
        "vistoria_avaliacoes(situacao, fase), anexos(id, caminho, nome_arquivo)"
    )
    .eq("veiculo_id", veiculo.id)
    .order("retirada_em", { ascending: false, nullsFirst: false })
    .order("id", { ascending: false })
  const lista = (vistorias ?? []) as unknown as {
    id: number
    tipo: string
    retirada_em: string | null
    devolvido_em: string | null
    analise_em: string | null
    criado_em: string
    motorista_id: number | null
    gestor_id: number | null
    odometro_inicial: number | null
    odometro_final: number | null
    vistoria_avaliacoes: { situacao: string; fase: string }[]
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

  const [manutencoes, multas, internos, aberta] = await Promise.all([
    frt
      .from("manutencoes")
      .select("id, tipo, descricao, data, km, valor, fornecedor, obs")
      .eq("veiculo_id", veiculo.id)
      .order("data", { ascending: false })
      .order("id", { ascending: false }),
    frt
      .from("multas")
      .select("id, descricao, data_infracao, valor, pontos, situacao, vencimento, motorista_id, obs")
      .eq("veiculo_id", veiculo.id)
      .order("data_infracao", { ascending: false, nullsFirst: false })
      .order("id", { ascending: false }),
    adm.from("usuarios_internos").select("id, nome").order("nome"),
    // Vistoria em aberto (retirada sem conferência) → botão "Fazer conferência".
    frt
      .from("vistorias")
      .select("id, retirada_em")
      .eq("veiculo_id", veiculo.id)
      .is("analise_em", null)
      .not("retirada_em", "is", null)
      .order("retirada_em", { ascending: false })
      .limit(1),
  ])
  const listaManutencoes = manutencoes.data ?? []
  const listaMultas = multas.data ?? []
  const conferenciaPendente = aberta.data?.[0]?.id ?? null
  const motoristas = (internos.data ?? []).map((p) => ({ valor: String(p.id), rotulo: p.nome }))
  const nomeInterno = new Map((internos.data ?? []).map((p) => [p.id, p.nome]))

  const alterados = (v: { vistoria_avaliacoes: { situacao: string; fase: string }[] }, fase: string) =>
    v.vistoria_avaliacoes.filter((a) => a.situacao === "alterado" && a.fase === fase).length
  const temFase = (v: { vistoria_avaliacoes: { fase: string }[] }, fase: string) =>
    v.vistoria_avaliacoes.some((a) => a.fase === fase)
  const novaVistoria = `/app/frota/vistorias/nova?veiculo=${encodeURIComponent(veiculo.placa)}`

  return (
    <>
      <CabecalhoPagina
        titulo={veiculo.placa}
        descricao={[veiculo.modelo, veiculo.marca, veiculo.cor, veiculo.ano].filter(Boolean).join(" · ")}
        selo={
          <>
            <Badge variant={varianteStatusVeiculo(veiculo.status)}>{rotuloStatusVeiculo(veiculo.status)}</Badge>
            <Badge variant="outline">{veiculo.proprio ? "Próprio" : "Alugado"}</Badge>
            {veiculo.ativo ? <Badge variant="sucesso">Ativo</Badge> : <Badge variant="neutra">Inativo</Badge>}
          </>
        }
        acoes={
          <>
            <FormVeiculo veiculo={veiculo} rotulo="Editar" empresaId={sessao.empresaId} />
            {conferenciaPendente && veiculo.status === "em_uso" && (
              <Button asChild variant="outline">
                <Link href={`/app/frota/vistorias/${conferenciaPendente}/devolucao`}>Fazer devolução</Link>
              </Button>
            )}
            {conferenciaPendente && veiculo.status === "aguardando_conferencia" && (
              <Button asChild variant="outline">
                <Link href={`/app/frota/vistorias/${conferenciaPendente}/conferencia`}>Fazer conferência</Link>
              </Button>
            )}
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

      <Card className="gap-3">
        <CardHeader>
          <CardTitle className="text-sm tracking-wide uppercase">Dados do veículo</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3">
          <dl className="grid gap-4 text-sm sm:grid-cols-4">
            <Item rotulo="Tipo">{rotuloTipoVeiculo(veiculo.tipo)}</Item>
            <Item rotulo="Km atual">{formatarKm(veiculo.km_atual)}</Item>
            <Item rotulo="Valor">{formatarMoeda(veiculo.valor_custo)}</Item>
            <Item rotulo="Chassi">{veiculo.chassi ?? "—"}</Item>
          </dl>
          {veiculo.rastreador_url && (
            <a
              href={veiculo.rastreador_url}
              target="_blank"
              rel="noreferrer"
              className="text-sm font-medium text-primary hover:underline"
            >
              Abrir rastreador
            </a>
          )}
          {veiculo.observacoes && (
            <p className="text-sm whitespace-pre-line text-muted-foreground">{veiculo.observacoes}</p>
          )}
        </CardContent>
      </Card>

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
                    {alterados(inicial, "retirada") ? (
                      <Badge variant="perigo">{alterados(inicial, "retirada")} alterado(s)</Badge>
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
                  <TableHead>Devolução</TableHead>
                  <TableHead>Motorista</TableHead>
                  <TableHead>Percorrido</TableHead>
                  <TableHead>Check. retirada</TableHead>
                  <TableHead>Check. devolução</TableHead>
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
                    <TableCell className="whitespace-nowrap text-muted-foreground">
                      {v.devolvido_em ? formatarDataHora(v.devolvido_em, fuso) : "—"}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {v.motorista_id ? (nome.get(v.motorista_id) ?? "—") : "—"}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-muted-foreground">
                      {formatarKm(kmRodados(v.odometro_inicial, v.odometro_final))}
                    </TableCell>
                    <TableCell>
                      {alterados(v, "retirada") ? (
                        <Badge variant="perigo">{alterados(v, "retirada")} alterado(s)</Badge>
                      ) : (
                        <Badge variant="sucesso">Regular</Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      {!temFase(v, "devolucao") ? (
                        <span className="text-muted-foreground">—</span>
                      ) : alterados(v, "devolucao") ? (
                        <Badge variant="perigo">{alterados(v, "devolucao")} alterado(s)</Badge>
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

      <section className="grid gap-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">Manutenções</h2>
          <FormManutencao veiculoId={veiculo.id} />
        </div>
        {listaManutencoes.length ? (
          <MolduraTabela>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Data</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead>Descrição</TableHead>
                  <TableHead>Km</TableHead>
                  <TableHead>Valor</TableHead>
                  <TableHead className="text-right">
                    <span className="sr-only">Ações</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {listaManutencoes.map((m) => (
                  <TableRow key={m.id}>
                    <TableCell className="whitespace-nowrap">{formatarData(m.data)}</TableCell>
                    <TableCell className="text-muted-foreground">{rotuloTipoManutencao(m.tipo)}</TableCell>
                    <TableCell className="max-w-sm truncate">{m.descricao}</TableCell>
                    <TableCell className="whitespace-nowrap text-muted-foreground">{formatarKm(m.km)}</TableCell>
                    <TableCell className="whitespace-nowrap text-muted-foreground">{formatarMoeda(m.valor)}</TableCell>
                    <TableCell className="text-right whitespace-nowrap">
                      <FormManutencao veiculoId={veiculo.id} manutencao={m} />
                      <BotaoExcluir nome={`manutenção de ${formatarData(m.data)}`} oQue="a manutenção" acao={excluirManutencao.bind(null, m.id)} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </MolduraTabela>
        ) : (
          <EstadoVazio icone={Wrench} titulo="Nenhuma manutenção registrada" />
        )}
      </section>

      <section className="grid gap-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">Multas</h2>
          <FormMulta veiculoId={veiculo.id} motoristas={motoristas} />
        </div>
        {listaMultas.length ? (
          <MolduraTabela>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Infração</TableHead>
                  <TableHead>Descrição</TableHead>
                  <TableHead>Motorista</TableHead>
                  <TableHead>Valor</TableHead>
                  <TableHead>Situação</TableHead>
                  <TableHead className="text-right">
                    <span className="sr-only">Ações</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {listaMultas.map((f) => (
                  <TableRow key={f.id}>
                    <TableCell className="whitespace-nowrap">{formatarData(f.data_infracao)}</TableCell>
                    <TableCell className="max-w-xs truncate">{f.descricao}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {f.motorista_id ? (nomeInterno.get(f.motorista_id) ?? "—") : "—"}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-muted-foreground">{formatarMoeda(f.valor)}</TableCell>
                    <TableCell>
                      <Badge variant={varianteSituacaoMulta(f.situacao)}>{rotuloSituacaoMulta(f.situacao)}</Badge>
                    </TableCell>
                    <TableCell className="text-right whitespace-nowrap">
                      <FormMulta veiculoId={veiculo.id} motoristas={motoristas} multa={f} />
                      <BotaoExcluir nome={`multa de ${formatarData(f.data_infracao)}`} oQue="a multa" acao={excluirMulta.bind(null, f.id)} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </MolduraTabela>
        ) : (
          <EstadoVazio icone={ReceiptText} titulo="Nenhuma multa registrada" />
        )}
      </section>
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

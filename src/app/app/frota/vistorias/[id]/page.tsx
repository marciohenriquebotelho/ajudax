import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Suspense } from "react"
import { ArrowLeft, Pencil } from "lucide-react"

import { CabecalhoPagina } from "@/components/cabecalho-pagina"
import { CarregandoTabela } from "@/components/tabela-estados"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { contextoInterno, obterFuso } from "@/lib/contexto"
import { formatarKm, kmRodados, rotuloSimNao } from "@/lib/frota"
import { formatarDataHora } from "@/lib/sla"
import { BotaoExcluirVistoria } from "../botao-excluir"
import { assinarFotos, carregarItens, carregarVistoria, lerId, numeroChamado } from "../dados"

export const metadata: Metadata = { title: "Vistoria" }

export default function DetalheVistoria({ params }: PageProps<"/app/frota/vistorias/[id]">) {
  return (
    <Suspense fallback={<CarregandoTabela linhas={10} />}>
      <Conteudo params={params} />
    </Suspense>
  )
}

async function Conteudo({ params }: { params: PageProps<"/app/frota/vistorias/[id]">["params"] }) {
  const id = lerId((await params).id)
  if (!id) notFound()

  const { supabase, adm, atd, frt } = await contextoInterno()
  const [vistoria, itens, fuso] = await Promise.all([carregarVistoria(frt, id), carregarItens(frt), obterFuso()])
  if (!vistoria) notFound()

  const idsPessoas = [vistoria.motorista_id, vistoria.gestor_id].filter((x): x is number => x != null)
  const [pessoas, chamado, fotos] = await Promise.all([
    adm.from("usuarios_internos").select("id, nome").in("id", idsPessoas.length ? idsPessoas : [0]),
    numeroChamado(atd, vistoria.chamado_id),
    assinarFotos(supabase, vistoria.anexos),
  ])
  const nome = new Map((pessoas.data ?? []).map((p) => [p.id, p.nome]))
  const pessoa = (pid: number | null) => (pid ? (nome.get(pid) ?? "—") : "—")

  const viagem = vistoria.tipo === "viagem"
  const placa = vistoria.veiculos?.placa ?? ""
  const voltarPara = placa ? `/app/frota/veiculos/${encodeURIComponent(placa)}` : "/app/frota/vistorias"
  const alterados = vistoria.vistoria_avaliacoes.filter((a) => a.situacao === "alterado" && a.fase === "retirada").length
  const rodados = kmRodados(vistoria.odometro_inicial, vistoria.odometro_final)

  return (
    <>
      <Link
        href={voltarPara}
        className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        {placa || "Vistorias"}
      </Link>
      <CabecalhoPagina
        titulo={`${viagem ? "Vistoria de viagem" : "Trâmite inicial"} · ${placa}`}
        selo={
          alterados ? (
            <Badge variant="perigo">{alterados === 1 ? "1 item alterado" : `${alterados} itens alterados`}</Badge>
          ) : (
            <Badge variant="sucesso">Sem alterações</Badge>
          )
        }
        acoes={
          <>
            <Button variant="outline" asChild>
              <Link href={`/app/frota/vistorias/${vistoria.id}/editar`}>
                <Pencil />
                Editar
              </Link>
            </Button>
            <BotaoExcluirVistoria id={vistoria.id} voltarPara={voltarPara} />
          </>
        }
      />

      <div className="grid items-start gap-5 lg:grid-cols-[1fr_22rem]">
        <div className="grid gap-5">
          <Card className="gap-3">
            <CardHeader>
              <CardTitle className="text-sm tracking-wide uppercase">{viagem ? "Saída" : "Registro"}</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
                <Item rotulo="Veículo">
                  {vistoria.veiculos ? `${vistoria.veiculos.placa} · ${vistoria.veiculos.modelo}` : "—"}
                </Item>
                {viagem ? (
                  <>
                    <Item rotulo="Motorista">{pessoa(vistoria.motorista_id)}</Item>
                    <Item rotulo="Cargo/função">{vistoria.ocupacao ?? "—"}</Item>
                    <Item rotulo="Retirada">{formatarDataHora(vistoria.retirada_em, fuso)}</Item>
                    <Item rotulo="Município visitado">{vistoria.municipio_visitado ?? "—"}</Item>
                    <Item rotulo="Odômetro inicial">{formatarKm(vistoria.odometro_inicial)}</Item>
                    <Item rotulo="Documento regular">{rotuloSimNao(vistoria.documento_regular)}</Item>
                    <Item rotulo="Chamado">
                      {chamado ? (
                        <Link href={`/app/chamados/${chamado.numero}`} className="text-primary hover:underline">
                          {chamado.numero}
                        </Link>
                      ) : vistoria.chamado_id ? (
                        "Sem acesso"
                      ) : (
                        "—"
                      )}
                      {chamado && <p className="truncate text-xs text-muted-foreground">{chamado.assunto}</p>}
                    </Item>
                  </>
                ) : (
                  <>
                    <Item rotulo="Responsável">{pessoa(vistoria.gestor_id)}</Item>
                    <Item rotulo="Data">{formatarDataHora(vistoria.analise_em ?? vistoria.criado_em, fuso)}</Item>
                    <Item rotulo="Odômetro">{formatarKm(vistoria.odometro_inicial)}</Item>
                  </>
                )}
                {vistoria.obs_retirada && (
                  <div className="sm:col-span-2 lg:col-span-3">
                    <Item rotulo="Observações">
                      <p className="whitespace-pre-line">{vistoria.obs_retirada}</p>
                    </Item>
                  </div>
                )}
              </dl>
            </CardContent>
          </Card>

          {viagem && (
            <Card className="gap-3">
              <CardHeader>
                <CardTitle className="text-sm tracking-wide uppercase">Conferência</CardTitle>
              </CardHeader>
              <CardContent>
                <dl className="grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
                  <Item rotulo="Gestor">{pessoa(vistoria.gestor_id)}</Item>
                  <Item rotulo="Devolução">{formatarDataHora(vistoria.devolvido_em, fuso)}</Item>
                  <Item rotulo="Análise">{formatarDataHora(vistoria.analise_em, fuso)}</Item>
                  <Item rotulo="Odômetro final">{formatarKm(vistoria.odometro_final)}</Item>
                  <Item rotulo="Percorrido">{formatarKm(rodados)}</Item>
                  <Item rotulo="Situação condizente">{rotuloSimNao(vistoria.situacao_condizente)}</Item>
                  <Item rotulo="Apto para próxima viagem">{rotuloSimNao(vistoria.apto_proxima)}</Item>
                  <Item rotulo="Combustível adequado">{rotuloSimNao(vistoria.combustivel_adequado)}</Item>
                  {vistoria.obs_entrega && (
                    <div className="sm:col-span-2 lg:col-span-3">
                      <Item rotulo="Observações de entrega">
                        <p className="whitespace-pre-line">{vistoria.obs_entrega}</p>
                      </Item>
                    </div>
                  )}
                </dl>
              </CardContent>
            </Card>
          )}

          <Card className="gap-3">
            <CardHeader>
              <CardTitle className="text-sm tracking-wide uppercase">Fotos</CardTitle>
            </CardHeader>
            <CardContent>
              {fotos.length ? (
                <ul className="flex flex-wrap gap-3">
                  {fotos.map((f) => (
                    <li key={f.id}>
                      {f.url ? (
                        <a href={f.url} target="_blank" rel="noreferrer" title={f.nome}>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={f.url} alt={f.nome} className="size-28 rounded-lg border object-cover hover:opacity-90" />
                        </a>
                      ) : (
                        <div className="flex size-28 items-center justify-center rounded-lg border p-2 text-center text-xs break-all">
                          {f.nome}
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">Nenhuma foto.</p>
              )}
            </CardContent>
          </Card>
        </div>

        <Card className="gap-3 lg:sticky lg:top-20">
          <CardHeader>
            <CardTitle className="text-sm tracking-wide uppercase">Checklist</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="grid gap-2.5 text-sm">
              {itens.map((item) => {
                const a = vistoria.vistoria_avaliacoes.find((x) => x.item_codigo === item.codigo && x.fase === "retirada")
                return (
                  <li key={item.codigo} className="grid gap-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <span>{item.nome}</span>
                      {a?.situacao === "alterado" ? (
                        <Badge variant="perigo">Alterado</Badge>
                      ) : a?.situacao === "regular" ? (
                        <Badge variant="sucesso">Regular</Badge>
                      ) : (
                        <Badge variant="neutra">—</Badge>
                      )}
                    </div>
                    {a?.observacao && <p className="text-xs text-muted-foreground">{a.observacao}</p>}
                  </li>
                )
              })}
            </ul>
          </CardContent>
        </Card>
      </div>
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

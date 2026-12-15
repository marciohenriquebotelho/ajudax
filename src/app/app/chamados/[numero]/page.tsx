import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Suspense } from "react"
import { ArrowLeft, Car, Layers, Link2, Star } from "lucide-react"

import { Conversa, type MensagemConversa } from "@/components/chamados/conversa"
import { FormResposta } from "@/components/chamados/form-resposta"
import { PrioridadeBadge, SlaBadge, StatusBadge } from "@/components/chamados/status-badge"
import { CarregandoTabela } from "@/components/tabela-estados"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { proximoVencimento, rotulosSla } from "@/lib/chamados"
import { contextoInterno, obterFuso } from "@/lib/contexto"
import { nomesSetores, SELECT_SETOR, setoresParaOpcoes } from "@/lib/setores"
import { formatarDataHora, formatarDuracao, formatarVencimento } from "@/lib/sla"
import { responderInterno } from "../acoes"
import {
  AdicionarResponsavel,
  Assumir,
  AvisoBloqueio,
  BloquearReabertura,
  CancelarChamado,
  ConverterEmNota,
  MudarPrioridade,
  MudarStatus,
  Reatribuir,
  Reclassificar,
  RemoverResponsavel,
  Transferir,
} from "./acoes-chamado"

export async function generateMetadata({ params }: PageProps<"/app/chamados/[numero]">): Promise<Metadata> {
  const { numero } = await params
  return { title: decodeURIComponent(numero).toUpperCase() }
}

export default function DetalheChamado({ params }: PageProps<"/app/chamados/[numero]">) {
  return (
    <>
      <Link
        href="/app/chamados"
        className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        Chamados
      </Link>
      <Suspense fallback={<CarregandoTabela linhas={8} />}>
        <Conteudo params={params} />
      </Suspense>
    </>
  )
}

const ANEXO = "id, nome_arquivo, tamanho_bytes, interno"
const mapa = <K,>(l: { id: K; nome: string }[] | null | undefined) => new Map((l ?? []).map((x) => [x.id, x.nome]))

async function Conteudo({ params }: { params: PageProps<"/app/chamados/[numero]">["params"] }) {
  const { numero: numeroParam } = await params
  const numero = decodeURIComponent(numeroParam).toUpperCase()
  const { sessao, adm, atd, frt } = await contextoInterno()
  const fuso = await obterFuso()

  const { data: c, error } = await atd
    .from("chamados")
    .select(
      "*, status(nome, cor, comportamento), prioridades(nome, cor), categorias(nome), canais_origem(nome), politicas_sla(nome)"
    )
    .eq("empresa_id", sessao.empresaId)
    .eq("numero", numero)
    .maybeSingle()
  if (error) throw new Error(error.message)
  if (!c) notFound()

  const [
    mensagens,
    anexosAbertura,
    eventos,
    status,
    prioridades,
    categorias,
    setores,
    equipe,
    cliente,
    solicitante,
    produto,
    tipos,
    rotulos,
    relacionado,
    corresponsaveis,
    vistoriasFrota,
  ] = await Promise.all([
    atd
      .from("mensagens")
      .select(`id, autor_id, autor_nome, autor_interno, interna, corpo, criado_em, anexos(${ANEXO})`)
      .eq("chamado_id", c.id)
      .order("criado_em"),
    atd.from("anexos").select(ANEXO).eq("chamado_id", c.id).is("mensagem_id", null).order("id"),
    atd
      .from("chamado_eventos")
      .select("id, tipo, autor_id, de, para, motivo, criado_em")
      .eq("chamado_id", c.id)
      .order("criado_em")
      .order("id"),
    atd.from("status").select("id, nome, cor, comportamento, ativo").order("ordem"),
    atd.from("prioridades").select("id, nome, cor, ativo").order("ordem"),
    atd.from("categorias").select("id, nome, ativo").order("ordem"),
    adm.from("setores").select(SELECT_SETOR),
    adm.from("usuarios_internos").select("id, user_id, nome, ativo, usuario_setores(setor_id)").order("nome"),
    adm.from("clientes").select("id, nome").eq("id", c.cliente_id).maybeSingle(),
    adm.from("solicitantes").select("nome, email, telefone, user_id").eq("id", c.solicitante_id).maybeSingle(),
    adm.from("produtos").select("nome").eq("id", c.produto_id).maybeSingle(),
    atd.from("tipos_evento").select("codigo, nome"),
    rotulosSla(atd),
    c.chamado_relacionado_id
      ? atd.from("chamados").select("numero").eq("id", c.chamado_relacionado_id).maybeSingle()
      : Promise.resolve({ data: null }),
    atd.from("chamado_responsaveis").select("usuario_id").eq("chamado_id", c.id).order("adicionado_em"),
    frt.from("vistorias").select("id, retirada_em, veiculos(placa)").eq("chamado_id", c.id).order("retirada_em"),
  ])

  const listaEquipe = equipe.data ?? []
  const nomeSetor = nomesSetores(setores.data ?? [])
  const nomeEquipe = mapa(listaEquipe)
  const pessoas = new Map<string, string>(listaEquipe.map((u) => [u.user_id, u.nome]))
  if (solicitante.data) pessoas.set(solicitante.data.user_id, solicitante.data.nome)

  // Concluído ainda aceita resposta e troca de status (conclusão por engano); cancelado, não.
  const encerrado = c.comportamento === "cancelado"
  const finalizado = encerrado || c.comportamento === "concluido"
  const ehAdmin = sessao.perfil === "administrador"
  const podeGerir = ehAdmin || c.responsavel_id == null || c.responsavel_id === sessao.usuarioId
  const meuUserId = listaEquipe.find((u) => u.id === sessao.usuarioId)?.user_id
  const idsCorresponsaveis = (corresponsaveis.data ?? []).map((r) => r.usuario_id)
  const podeGerirResponsaveis = podeGerir || idsCorresponsaveis.includes(sessao.usuarioId)
  const agora = new Date()
  const vencimento = proximoVencimento(c)

  const conversa: MensagemConversa[] = [
    {
      id: 0,
      autor_nome: solicitante.data?.nome ?? "Solicitante",
      autor_interno: false,
      interna: false,
      corpo: c.descricao,
      criado_em: c.aberto_em,
      anexos: anexosAbertura.data ?? [],
    },
    ...(mensagens.data ?? []),
  ]

  const opcoesStatus = (status.data ?? [])
    .filter((s) => s.ativo)
    .map((s) => ({ valor: String(s.id), rotulo: s.nome, cor: s.cor, comportamento: s.comportamento }))
  const opcoesPrioridade = (prioridades.data ?? [])
    .filter((p) => p.ativo || p.id === c.prioridade_id)
    .map((p) => ({ valor: String(p.id), rotulo: p.nome, cor: p.cor }))
  const opcoesCategoria = (categorias.data ?? [])
    .filter((x) => x.ativo && x.id !== c.categoria_id)
    .map((x) => ({ valor: String(x.id), rotulo: x.nome }))
  const opcoesSetor = setoresParaOpcoes(setores.data ?? [])
    .filter((s) => s.ativo && s.id !== c.setor_id)
    .map((s) => ({ valor: String(s.id), rotulo: s.nome }))
  // Atende o setor quem está nele, no pai ou num subsetor (a regra vale no banco; aqui só as opções)
  const setorDoChamado = (setores.data ?? []).find((s) => s.id === c.setor_id)
  const setoresQueAtendem = new Set([
    c.setor_id,
    ...(setorDoChamado?.setor_pai_id ? [setorDoChamado.setor_pai_id] : []),
    ...(setores.data ?? []).filter((s) => s.setor_pai_id === c.setor_id).map((s) => s.id),
  ])
  const opcoesAtendente = listaEquipe
    .filter((u) => u.ativo && u.id !== c.responsavel_id && u.usuario_setores.some((us) => setoresQueAtendem.has(us.setor_id)))
    .map((u) => ({ valor: String(u.id), rotulo: u.id === sessao.usuarioId ? `${u.nome} (eu)` : u.nome }))

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="min-w-0 space-y-5">
        <Card className="gap-3">
          <CardContent className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-sm font-bold text-primary">{c.numero}</span>
              {c.status && <StatusBadge nome={c.status.nome} cor={c.status.cor} />}
              <Badge variant="outline" className="gap-1.5 text-xs">
                <Layers className="size-3" />
                {nomeSetor.get(c.setor_id) ?? "Sem setor"}
              </Badge>
              <SlaBadge situacao={c.situacao_sla} rotulo={rotulos[c.situacao_sla] ?? c.situacao_sla} />
              {c.reaberturas > 0 && (
                <Badge variant="terciaria">
                  Reaberto {c.reaberturas}×
                </Badge>
              )}
            </div>
            <h1 className="text-xl font-extrabold tracking-tight break-words">{c.assunto}</h1>
            <p className="text-sm text-muted-foreground">
              {cliente.data?.nome ?? "—"} · {solicitante.data?.nome ?? "—"} · aberto em {formatarDataHora(c.aberto_em, fuso)} via{" "}
              {c.canais_origem?.nome ?? "—"}
            </p>
            {relacionado.data && (
              <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                <Link2 className="size-4" />
                Relacionado a{" "}
                <Link href={`/app/chamados/${relacionado.data.numero}`} className="font-semibold text-primary hover:underline">
                  {relacionado.data.numero}
                </Link>
              </p>
            )}
          </CardContent>
        </Card>

        <section aria-label="Conversa e movimentações" className="space-y-5">
          <Conversa
            mensagens={conversa}
            fuso={fuso}
            ladoEquipe
            numerar
            acaoMensagem={(m) =>
              m.id > 0 && m.autor_interno && !m.interna && !encerrado && (ehAdmin || c.responsavel_id === sessao.usuarioId || idsCorresponsaveis.includes(sessao.usuarioId) || m.autor_id === meuUserId) ? (
                <ConverterEmNota mensagemId={m.id} />
              ) : null
            }
            eventos={eventos.data ?? []}
            nomes={{
              tipos: Object.fromEntries((tipos.data ?? []).map((t) => [t.codigo, t.nome])),
              pessoas,
              status: mapa(status.data),
              categorias: mapa(categorias.data),
              prioridades: mapa(prioridades.data),
              setores: nomeSetor,
              responsaveis: nomeEquipe,
            }}
          />
          {encerrado ? (
            <p className="rounded-xl border border-dashed bg-card/60 p-4 text-center text-sm text-muted-foreground">
              Chamado encerrado. Só o solicitante pode reabri-lo.
            </p>
          ) : (
            <FormResposta
              empresaId={sessao.empresaId}
              responder={responderInterno.bind(null, c.id)}
              permitirNota
              placeholder="Responda ao solicitante…"
            />
          )}
        </section>
      </div>

      <aside className="space-y-5 lg:sticky lg:top-20">
        {!encerrado && (
          <Card className="gap-3">
            <CardHeader>
              <CardTitle className="text-sm tracking-wide uppercase">Ações</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-2">
              {c.responsavel_id == null && opcoesAtendente.some((o) => o.valor === String(sessao.usuarioId)) && (
                <Assumir chamadoId={c.id} className="w-full" />
              )}
              <MudarStatus chamadoId={c.id} atual={String(c.status_id)} opcoes={opcoesStatus} />
              {!finalizado && <Reclassificar chamadoId={c.id} opcoes={opcoesCategoria} categoriaAtual={c.categorias?.nome ?? "—"} />}
              {podeGerir && (
                <Reatribuir
                  chamadoId={c.id}
                  opcoes={opcoesAtendente}
                  responsavelAtual={c.responsavel_id ? (nomeEquipe.get(c.responsavel_id) ?? "—") : "Sem responsável"}
                />
              )}
              {podeGerir && <Transferir chamadoId={c.id} opcoes={opcoesSetor} setorAtual={nomeSetor.get(c.setor_id) ?? "—"} />}
              {!c.reabertura_bloqueada && <BloquearReabertura chamadoId={c.id} />}
              {!finalizado && <CancelarChamado chamadoId={c.id} />}
            </CardContent>
          </Card>
        )}

        <Card className="gap-3">
          <CardHeader>
            <CardTitle className="text-sm tracking-wide uppercase">Detalhes</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid gap-3 text-sm">
              <Item rotulo="Status">{c.status && <StatusBadge nome={c.status.nome} cor={c.status.cor} />}</Item>
              <Item rotulo="Prioridade">
                {encerrado ? (
                  c.prioridades && <PrioridadeBadge nome={c.prioridades.nome} cor={c.prioridades.cor} />
                ) : (
                  <MudarPrioridade chamadoId={c.id} atual={String(c.prioridade_id)} opcoes={opcoesPrioridade} />
                )}
              </Item>
              <Item rotulo="Responsáveis">
                <ul className="grid gap-1">
                  <li className="flex items-center gap-1.5">
                    {c.responsavel_id ? (
                      <>
                        {nomeEquipe.get(c.responsavel_id)}
                        <Badge variant="outline" className="py-0 text-[10px]">Principal</Badge>
                      </>
                    ) : (
                      <span className="text-muted-foreground italic">Sem responsável</span>
                    )}
                  </li>
                  {idsCorresponsaveis.map((id) => (
                    <li key={id} className="flex items-center justify-between gap-1.5">
                      <span>{nomeEquipe.get(id) ?? "—"}</span>
                      {podeGerirResponsaveis && !encerrado && (
                        <RemoverResponsavel chamadoId={c.id} atendenteId={id} nome={nomeEquipe.get(id) ?? ""} />
                      )}
                    </li>
                  ))}
                </ul>
                {podeGerirResponsaveis && !encerrado && (
                  <AdicionarResponsavel
                    chamadoId={c.id}
                    semPrincipal={c.responsavel_id == null}
                    opcoes={listaEquipe
                      .filter((u) => u.ativo && u.id !== c.responsavel_id && !idsCorresponsaveis.includes(u.id))
                      .map((u) => ({ valor: String(u.id), rotulo: u.id === sessao.usuarioId ? `${u.nome} (eu)` : u.nome }))}
                  />
                )}
              </Item>
              <Item rotulo="Setor">{nomeSetor.get(c.setor_id) ?? "—"}</Item>
              <Item rotulo="Produto">{produto.data?.nome ?? "—"}</Item>
              <Item rotulo="Categoria">{c.categorias?.nome ?? "—"}</Item>
              <Item rotulo="Cliente">
                {ehAdmin && cliente.data ? (
                  <Link href={`/app/admin/clientes/${cliente.data.id}`} className="text-primary hover:underline">
                    {cliente.data.nome}
                  </Link>
                ) : (
                  (cliente.data?.nome ?? "—")
                )}
              </Item>
              <Item rotulo="Solicitante">
                <p>{solicitante.data?.nome ?? "—"}</p>
                {solicitante.data && (
                  <p className="text-xs break-all text-muted-foreground">
                    {[solicitante.data.email, solicitante.data.telefone].filter(Boolean).join(" · ")}
                  </p>
                )}
              </Item>
              {c.aberto_por_id && <Item rotulo="Aberto por">{nomeEquipe.get(c.aberto_por_id) ?? "—"}</Item>}
            </dl>
            {c.reabertura_bloqueada && c.motivo_bloqueio_reabertura && (
              <div className="mt-3">
                <AvisoBloqueio motivo={c.motivo_bloqueio_reabertura} />
              </div>
            )}
          </CardContent>
        </Card>

        {(vistoriasFrota.data ?? []).length > 0 && (
          <Card className="gap-3">
            <CardHeader>
              <CardTitle className="text-sm tracking-wide uppercase">Frota</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="grid gap-2 text-sm">
                {(vistoriasFrota.data ?? []).map((v) => (
                  <li key={v.id}>
                    <Link href={`/app/frota/vistorias/${v.id}`} className="flex items-center gap-2 text-primary hover:underline">
                      <Car className="size-4 shrink-0" />
                      <span className="font-semibold">{v.veiculos?.placa ?? "Veículo"}</span>
                      <span className="text-muted-foreground">{formatarDataHora(v.retirada_em, fuso)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        )}

        <Card className="gap-3">
          <CardHeader>
            <CardTitle className="text-sm tracking-wide uppercase">SLA · {c.politicas_sla?.nome}</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid gap-3 text-sm">
              {!["pausado", "encerrado"].includes(c.situacao_sla) && vencimento && (
                <Item rotulo="Próximo vencimento">{formatarVencimento(vencimento, agora)}</Item>
              )}
              <Item rotulo={`1ª resposta (${formatarDuracao(c.prazo_primeira_resposta_min)})`}>
                {c.primeira_resposta_em
                  ? `Respondido em ${formatarDataHora(c.primeira_resposta_em, fuso)}`
                  : `Vence ${formatarDataHora(c.vence_primeira_resposta_em, fuso)}`}
                {c.sla_primeira_resposta_violado && <Badge variant="perigo" className="ml-1">Violado</Badge>}
              </Item>
              <Item rotulo={`Resolução (${formatarDuracao(c.prazo_resolucao_min)})`}>
                {c.concluido_em && finalizado
                  ? `Concluído em ${formatarDataHora(c.concluido_em, fuso)}`
                  : `Vence ${formatarDataHora(c.vence_resolucao_em, fuso)}`}
                {c.sla_resolucao_violado && <Badge variant="perigo" className="ml-1">Violado</Badge>}
              </Item>
              {c.sla_minutos_pausados > 0 && <Item rotulo="Tempo pausado">{formatarDuracao(c.sla_minutos_pausados)}</Item>}
              {c.avaliado_em && (
                <Item rotulo="Avaliação">
                  <span className="flex items-center gap-1">
                    <Star className="size-4 fill-alerta text-alerta" /> {c.avaliacao_nota} de 5
                  </span>
                  {c.avaliacao_comentario && <p className="text-xs text-muted-foreground italic">“{c.avaliacao_comentario}”</p>}
                </Item>
              )}
            </dl>
          </CardContent>
        </Card>
      </aside>
    </div>
  )
}

function Item({ rotulo, children }: { rotulo: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{rotulo}</dt>
      <dd className="font-medium">{children}</dd>
    </div>
  )
}

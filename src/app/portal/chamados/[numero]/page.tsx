import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Suspense } from "react"
import { ArrowLeft, Ban, Link2, Plus, Star } from "lucide-react"

import { Conversa, type MensagemConversa } from "@/components/chamados/conversa"
import { FormResposta } from "@/components/chamados/form-resposta"
import { StatusBadge } from "@/components/chamados/status-badge"
import { CarregandoTabela } from "@/components/tabela-estados"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { contextoPortal, obterFuso } from "@/lib/contexto"
import { formatarDataHora } from "@/lib/sla"
import { responderPortal } from "../acoes"
import { Avaliar, Cancelar, Reabrir } from "./acoes-portal"

export async function generateMetadata({ params }: PageProps<"/portal/chamados/[numero]">): Promise<Metadata> {
  const { numero } = await params
  return { title: decodeURIComponent(numero).toUpperCase() }
}

export default function DetalheChamadoPortal({ params, searchParams }: PageProps<"/portal/chamados/[numero]">) {
  return (
    <>
      <Link
        href="/portal/chamados"
        className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        Chamados
      </Link>
      <Suspense fallback={<CarregandoTabela linhas={6} />}>
        <Conteudo params={params} searchParams={searchParams} />
      </Suspense>
    </>
  )
}

const ANEXO = "id, nome_arquivo, tamanho_bytes, interno"

async function Conteudo({
  params,
  searchParams,
}: {
  params: PageProps<"/portal/chamados/[numero]">["params"]
  searchParams: PageProps<"/portal/chamados/[numero]">["searchParams"]
}) {
  const [{ numero: numeroParam }, busca] = await Promise.all([params, searchParams])
  const numero = decodeURIComponent(numeroParam).toUpperCase()
  const { sessao, adm, atd } = await contextoPortal()
  const fuso = await obterFuso()

  // Busca por empresa + número (o RLS já restringe à empresa e ao solicitante/cliente)
  const { data: c, error } = await atd
    .from("chamados")
    .select(
      "id, numero, assunto, descricao, comportamento, aberto_em, solicitante_id, produto_id, chamado_relacionado_id, reaberturas, avaliacao_nota, avaliacao_comentario, avaliado_em, status(nome, cor), categorias(nome)"
    )
    .eq("empresa_id", sessao.empresaId)
    .eq("numero", numero)
    .maybeSingle()
  if (error) throw new Error(error.message)
  if (!c) notFound()

  const [mensagens, anexosAbertura, acoes, produto, solicitante, relacionado] = await Promise.all([
    atd
      .from("mensagens")
      .select(`id, autor_nome, autor_interno, interna, corpo, criado_em, anexos(${ANEXO})`)
      .eq("chamado_id", c.id)
      .order("criado_em"),
    atd.from("anexos").select(ANEXO).eq("chamado_id", c.id).is("mensagem_id", null).order("id"),
    atd.rpc("acoes_chamado", { p_chamado: c.id }),
    adm.from("produtos").select("nome").eq("id", c.produto_id).maybeSingle(),
    c.solicitante_id === sessao.usuarioId
      ? Promise.resolve({ data: { nome: sessao.nome } })
      : adm.from("solicitantes").select("nome").eq("id", c.solicitante_id).maybeSingle(),
    c.chamado_relacionado_id
      ? atd.from("chamados").select("numero").eq("id", c.chamado_relacionado_id).maybeSingle()
      : Promise.resolve({ data: null }),
  ])
  const pode = acoes.data?.[0]
  const nomeSolicitante = solicitante.data?.nome ?? "Solicitante"

  // A descrição da abertura entra como a primeira mensagem da conversa
  const conversa: MensagemConversa[] = [
    {
      id: 0,
      autor_nome: nomeSolicitante,
      autor_interno: false,
      interna: false,
      corpo: c.descricao,
      criado_em: c.aberto_em,
      anexos: anexosAbertura.data ?? [],
    },
    ...(mensagens.data ?? []),
  ]

  return (
    <>
      <Card className="gap-3">
        <CardContent className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-sm font-bold text-primary">{c.numero}</span>
            {c.status && <StatusBadge nome={c.status.nome} cor={c.status.cor} />}
          </div>
          <h1 className="text-xl font-extrabold tracking-tight break-words">{c.assunto}</h1>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-4">
            <Info rotulo="Produto" valor={produto.data?.nome ?? "—"} />
            <Info rotulo="Categoria" valor={c.categorias?.nome ?? "—"} />
            <Info rotulo="Aberto em" valor={formatarDataHora(c.aberto_em, fuso)} />
            <Info rotulo="Solicitante" valor={nomeSolicitante} />
          </dl>
          {relacionado.data && (
            <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <Link2 className="size-4" />
              Relacionado ao chamado{" "}
              <Link href={`/portal/chamados/${relacionado.data.numero}`} className="font-semibold text-primary hover:underline">
                {relacionado.data.numero}
              </Link>
            </p>
          )}
          {(pode?.pode_avaliar || pode?.pode_reabrir || pode?.pode_cancelar || pode?.pode_abrir_vinculado) && (
            <div className="flex flex-wrap gap-2 border-t pt-3">
              {pode.pode_avaliar && <Avaliar chamadoId={c.id} abrirAoCarregar={busca.avaliar === "1"} />}
              {pode.pode_reabrir && (
                <Reabrir
                  chamadoId={c.id}
                  prazo={pode.reabrir_ate ? formatarDataHora(pode.reabrir_ate, fuso) : undefined}
                />
              )}
              {pode.pode_abrir_vinculado && (
                <Button asChild variant="outline">
                  <Link href={`/portal/chamados/novo?relacionado=${c.numero}`}>
                    <Plus />
                    Abrir novo chamado vinculado
                  </Link>
                </Button>
              )}
              {pode.pode_cancelar && <Cancelar chamadoId={c.id} />}
            </div>
          )}
        </CardContent>
      </Card>

      {c.avaliado_em && c.avaliacao_nota && (
        <Card className="gap-2">
          <CardContent className="flex flex-wrap items-center gap-2 text-sm">
            <span className="font-semibold">Sua avaliação:</span>
            <span className="flex" aria-label={`${c.avaliacao_nota} de 5`}>
              {[1, 2, 3, 4, 5].map((n) => (
                <Star
                  key={n}
                  className={n <= c.avaliacao_nota! ? "size-4 fill-alerta text-alerta" : "size-4 text-muted-foreground/40"}
                />
              ))}
            </span>
            {c.avaliacao_comentario && <span className="text-muted-foreground">“{c.avaliacao_comentario}”</span>}
          </CardContent>
        </Card>
      )}

      <section aria-label="Conversa" className="space-y-4">
        <Conversa mensagens={conversa} fuso={fuso} ladoEquipe={false} />
      </section>

      {pode?.pode_responder ? (
        <FormResposta
          empresaId={sessao.empresaId}
          responder={responderPortal.bind(null, c.id)}
          placeholder="Responda a equipe ou acrescente informações…"
        />
      ) : (
        <p className="flex items-center justify-center gap-2 rounded-xl border border-dashed bg-card/60 p-4 text-center text-sm text-muted-foreground">
          <Ban className="size-4" />
          {c.comportamento === "concluido"
            ? "Chamado concluído. Se o problema continua, use Reabrir."
            : "Este chamado está encerrado."}
        </p>
      )}
    </>
  )
}

function Info({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{rotulo}</dt>
      <dd className="truncate font-medium">{valor}</dd>
    </div>
  )
}

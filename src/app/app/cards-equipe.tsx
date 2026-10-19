import Link from "next/link"
import { CheckCircle2 } from "lucide-react"

import { SlaBadge, StatusBadge } from "@/components/chamados/status-badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import type { LinhaChamado } from "@/lib/chamados"
import { formatarDataHora, formatarVencimento } from "@/lib/sla"
import { cn } from "@/lib/utils"

export type MembroEquipe = { id: number; nome: string; disponivel: boolean }

/** Até 3 por linha, mas com 1 ou 2 pessoas os cards ocupam a largura toda (sem vão à direita). */
const COLUNAS_EQUIPE: Record<number, string> = { 1: "sm:grid-cols-1", 2: "lg:grid-cols-2", 3: "lg:grid-cols-3" }

type Contexto = { rotulosSla: Record<string, string>; fuso: string; agora: Date }

/** Altura fixa de cada chamado na lista compacta (3 linhas). */
const ALTURA_ITEM = "h-[5.5rem]"
/** Card da equipe: 3 chamados visíveis (3 × 5.5rem + divisórias); o resto, na rolagem. */
const ALTURA_3_ITENS = "max-h-[16.6rem]"

/** Ordem de vencimento; sem vencimento (pausado) vai para o fim. */
export function porVencimento(a: LinhaChamado, b: LinhaChamado) {
  return (a.vencimento ?? "9999").localeCompare(b.vencimento ?? "9999")
}

/**
 * Lista compacta de chamados com altura fixa e rolagem própria
 * (cards da equipe e prazos em risco).
 */
export function ListaCompacta({
  chamados,
  mostrarResponsavel = false,
  vazio = "Nenhum chamado",
  className,
  ...ctx
}: Contexto & {
  chamados: LinhaChamado[]
  mostrarResponsavel?: boolean
  vazio?: string
  className?: string
}) {
  if (!chamados.length) {
    return (
      <div className={cn("flex flex-col items-center justify-center gap-1 text-muted-foreground", className)}>
        <CheckCircle2 className="size-5" />
        <p className="text-sm">{vazio}</p>
      </div>
    )
  }
  return (
    <ul className={cn("divide-y overflow-y-auto", className)}>
      {chamados.map((c) => {
        const ativo = !["pausado", "encerrado"].includes(c.situacao_sla)
        return (
          <li key={c.id}>
            <Link
              href={`/app/chamados/${c.numero}`}
              className={cn("block space-y-1.5 overflow-hidden px-4 py-2.5 transition-colors hover:bg-muted/50", ALTURA_ITEM)}
            >
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-bold text-primary">{c.numero}</span>
                {ativo && c.vencimento && (
                  <time
                    dateTime={c.vencimento}
                    title={formatarDataHora(c.vencimento, ctx.fuso)}
                    className="ml-auto text-xs text-muted-foreground"
                  >
                    {formatarVencimento(c.vencimento, ctx.agora)}
                  </time>
                )}
              </div>
              <p className="truncate text-sm font-medium" title={c.assunto}>
                {c.assunto}
              </p>
              <div className="flex items-center gap-1.5 overflow-hidden">
                <SlaBadge situacao={c.situacao_sla} rotulo={ctx.rotulosSla[c.situacao_sla] ?? c.situacao_sla} />
                {c.status && <StatusBadge nome={c.status.nome} cor={c.status.cor} />}
                {mostrarResponsavel && (
                  <span className="ml-auto min-w-0 truncate text-xs text-muted-foreground">
                    {c.responsavel ?? <span className="italic">Sem responsável</span>}
                  </span>
                )}
              </div>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}

/** Um card por atendente, com os chamados em que ele é o responsável principal. */
export function CardsEquipe({
  equipe,
  chamados,
  ...ctx
}: Contexto & {
  equipe: MembroEquipe[]
  chamados: LinhaChamado[]
}) {
  const porResponsavel = new Map<number, LinhaChamado[]>()
  for (const c of chamados) {
    if (c.responsavel_id == null) continue
    porResponsavel.set(c.responsavel_id, [...(porResponsavel.get(c.responsavel_id) ?? []), c])
  }

  return (
    <div className={cn("grid gap-3 sm:grid-cols-2", COLUNAS_EQUIPE[Math.min(equipe.length, 3)])}>
      {equipe.map((m) => {
        const lista = (porResponsavel.get(m.id) ?? []).sort(porVencimento)
        return (
          <Card key={m.id} className="gap-0 overflow-hidden py-0">
            <CardHeader className="flex flex-row items-center gap-2 border-b px-4 py-3">
              <span
                className={cn("size-2 shrink-0 rounded-full", m.disponivel ? "bg-sucesso" : "bg-muted-foreground")}
                title={m.disponivel ? "Disponível" : "Indisponível"}
              />
              <CardTitle className="min-w-0 truncate text-sm" title={m.nome}>
                {m.nome}
              </CardTitle>
              <span className="ml-auto shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs font-semibold tabular-nums">
                {lista.length}
              </span>
            </CardHeader>
            <CardContent className="p-0">
              <ListaCompacta chamados={lista} className={cn(ALTURA_3_ITENS, "min-h-32")} {...ctx} />
            </CardContent>
          </Card>
        )
      })}
    </div>
  )
}

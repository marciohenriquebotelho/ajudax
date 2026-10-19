import { Clock, PauseCircle, CheckCircle2, AlertTriangle, AlarmClock } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import type { SituacaoSla } from "@/lib/dominios"
import { cn } from "@/lib/utils"

/** Status do chamado com a cor cadastrada pela empresa. */
export function StatusBadge({ nome, cor, className }: { nome: string; cor: string; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex w-fit shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap",
        className
      )}
      style={{ borderColor: `${cor}55`, backgroundColor: `${cor}18`, color: cor }}
    >
      <span aria-hidden className="size-1.5 rounded-full" style={{ backgroundColor: cor }} />
      {nome}
    </span>
  )
}

/** Prioridade: só ordena a fila; cor da empresa. */
export function PrioridadeBadge({ nome, cor }: { nome: string; cor: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap">
      <span aria-hidden className="size-2 rounded-sm" style={{ backgroundColor: cor }} />
      {nome}
    </span>
  )
}

const VARIANTE_SLA: Record<SituacaoSla, "perigo" | "alerta" | "sucesso" | "neutra"> = {
  vencido: "perigo",
  proximo: "alerta",
  no_prazo: "sucesso",
  pausado: "neutra",
  encerrado: "neutra",
}

const ICONE_SLA = {
  vencido: AlertTriangle,
  proximo: AlarmClock,
  no_prazo: Clock,
  pausado: PauseCircle,
  encerrado: CheckCircle2,
} as const

/**
 * Situação de SLA (calculada no banco). Cores pelos tokens do design system;
 * o rótulo vem da tabela de domínio situacoes_sla.
 */
export function SlaBadge({
  situacao,
  rotulo,
  detalhe,
}: {
  situacao: string
  rotulo: string
  detalhe?: string
}) {
  const s = (situacao in VARIANTE_SLA ? situacao : "no_prazo") as SituacaoSla
  const Icone = ICONE_SLA[s]
  return (
    <Badge variant={VARIANTE_SLA[s]} title={detalhe}>
      <Icone />
      {rotulo}
      {detalhe && <span className="font-normal opacity-80">· {detalhe}</span>}
    </Badge>
  )
}

import { TrendingUp } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import type { Json } from "@/types/database"
import { formatarDataHora, formatarDuracao } from "@/lib/sla"

export type EventoChamado = {
  id: number
  tipo: string
  autor_id: string | null
  de: Json | null
  para: Json | null
  motivo: string | null
  criado_em: string
}

/** Nomes para traduzir os ids guardados em de/para. */
export type Nomes = {
  tipos: Record<string, string>
  pessoas: Map<string, string>
  status: Map<number, string>
  categorias: Map<number, string>
  prioridades: Map<number, string>
  setores: Map<number, string>
  responsaveis: Map<number, string>
}

type Obj = Record<string, unknown>
const obj = (j: Json | null): Obj => (j && typeof j === "object" && !Array.isArray(j) ? (j as Obj) : {})
const num = (v: unknown) => (typeof v === "number" ? v : null)

function deParaTexto(e: EventoChamado, n: Nomes): { texto?: string; aumentouPrazo?: boolean } {
  const de = obj(e.de)
  const para = obj(e.para)
  const nome = (m: Map<number, string>, v: unknown, vazio = "—") => {
    const id = num(v)
    return id == null ? vazio : (m.get(id) ?? `#${id}`)
  }
  switch (e.tipo) {
    case "status_alterado":
      return { texto: `${nome(n.status, de.status_id)} → ${nome(n.status, para.status_id)}` }
    case "categoria_alterada":
      return {
        texto: `${nome(n.categorias, de.categoria_id)} → ${nome(n.categorias, para.categoria_id)} (resolução ${formatarDuracao(num(de.prazo_resolucao_min))} → ${formatarDuracao(num(para.prazo_resolucao_min))})`,
        aumentouPrazo: para.aumentou_prazo === true,
      }
    case "prioridade_alterada":
      return { texto: `${nome(n.prioridades, de.prioridade_id)} → ${nome(n.prioridades, para.prioridade_id)}` }
    case "setor_alterado":
      return { texto: `${nome(n.setores, de.setor_id)} → ${nome(n.setores, para.setor_id)}` }
    case "responsavel_alterado":
      return {
        texto: `${nome(n.responsaveis, de.responsavel_id, "sem responsável")} → ${nome(n.responsaveis, para.responsavel_id, "sem responsável")}`,
      }
    case "responsavel_adicionado":
      return { texto: nome(n.responsaveis, para.responsavel_id) }
    case "responsavel_removido":
      return { texto: nome(n.responsaveis, de.responsavel_id) }
    case "sla_vencido":
      return {
        texto: `${para.prazo === "primeira_resposta" ? "1ª resposta" : "Resolução"} · responsável: ${nome(n.responsaveis, para.responsavel_id, "nenhum")}`,
      }
    case "avaliado":
      return { texto: `Nota ${num(para.nota) ?? "—"} de 5` }
    case "criado":
      return {
        texto: `${nome(n.categorias, para.categoria_id)} · ${nome(n.setores, para.setor_id)} · ${nome(n.prioridades, para.prioridade_id)}`,
      }
    default:
      return {}
  }
}

/** Eventos que já aparecem como mensagem na conversa (não repetir). */
export const EVENTOS_DE_MENSAGEM = new Set(["mensagem_publica", "nota_interna"])

/**
 * Uma movimentação do histórico (imutável), exibida como linha discreta
 * entre as mensagens da conversa, em ordem cronológica.
 */
export function LinhaEvento({
  evento: e,
  nomes,
  fuso,
  numero,
}: {
  evento: EventoChamado
  nomes: Nomes
  fuso: string
  numero?: number
}) {
  const { texto, aumentouPrazo } = deParaTexto(e, nomes)
  const autor = e.autor_id ? (nomes.pessoas.get(e.autor_id) ?? "Usuário") : "Sistema"
  return (
    <li className="flex items-center gap-3 py-0.5" aria-label={`Movimentação: ${nomes.tipos[e.tipo] ?? e.tipo}`}>
      <span className="h-px flex-1 bg-border" aria-hidden />
      <div className="max-w-[85%] rounded-lg border bg-muted/60 px-3 py-1 text-center text-xs text-muted-foreground">
        {numero && <span className="mr-1.5 font-mono text-[10px] font-bold tabular-nums">#{numero}</span>}
        <span className="font-semibold text-foreground">{nomes.tipos[e.tipo] ?? e.tipo}</span>
        {texto && <span>: {texto}</span>}
        {aumentouPrazo && (
          <Badge variant="alerta" className="ml-1.5 py-0">
            <TrendingUp />
            Aumentou o prazo
          </Badge>
        )}
        {e.motivo && <span className="italic"> · “{e.motivo}”</span>}
        <span className="whitespace-nowrap"> · {autor}, {formatarDataHora(e.criado_em, fuso)}</span>
      </div>
      <span className="h-px flex-1 bg-border" aria-hidden />
    </li>
  )
}

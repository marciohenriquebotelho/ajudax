import "server-only"

import { nomesSetores, SELECT_SETOR } from "@/lib/setores"
import type { schemas } from "@/lib/supabase/schemas"

type Adm = ReturnType<typeof schemas>["adm"]
type Atd = ReturnType<typeof schemas>["atd"]

/** Colunas das listas de chamados da área interna. */
export const SELECT_LISTA =
  "id, numero, assunto, comportamento, situacao_sla, cliente_id, solicitante_id, produto_id, setor_id, responsavel_id, " +
  "primeira_resposta_em, vence_primeira_resposta_em, vence_resolucao_em, aberto_em, atualizado_em, " +
  "status(nome, cor), prioridades(nome, cor, ordem), categorias(nome)"

export type LinhaChamadoBruta = {
  id: number
  numero: string
  assunto: string
  comportamento: string
  situacao_sla: string
  cliente_id: number
  solicitante_id: number
  produto_id: number
  setor_id: number
  responsavel_id: number | null
  primeira_resposta_em: string | null
  vence_primeira_resposta_em: string | null
  vence_resolucao_em: string | null
  aberto_em: string
  atualizado_em: string
  status: { nome: string; cor: string } | null
  prioridades: { nome: string; cor: string; ordem: number } | null
  categorias: { nome: string } | null
}

export type LinhaChamado = LinhaChamadoBruta & {
  cliente: string
  produto: string
  setor: string
  responsavel: string | null
  /** Próximo vencimento relevante: 1ª resposta (se pendente) ou resolução. */
  vencimento: string | null
}

/** Vencimento que importa agora (mesma regra de app.calcular_situacao_sla). */
export function proximoVencimento(c: Pick<LinhaChamadoBruta, "primeira_resposta_em" | "vence_primeira_resposta_em" | "vence_resolucao_em">) {
  if (!c.primeira_resposta_em && c.vence_primeira_resposta_em && c.vence_resolucao_em) {
    return c.vence_primeira_resposta_em < c.vence_resolucao_em ? c.vence_primeira_resposta_em : c.vence_resolucao_em
  }
  return c.vence_resolucao_em
}

function mapa(linhas: { id: number; nome: string }[] | null) {
  return new Map((linhas ?? []).map((l) => [l.id, l.nome]))
}

/**
 * Nomes de cliente, produto, setor e responsável. Ficam em `administracao`
 * (o PostgREST não embute entre schemas), então vêm em consultas à parte,
 * só com os ids presentes na lista.
 */
export async function completarLinhas(adm: Adm, linhas: LinhaChamadoBruta[]): Promise<LinhaChamado[]> {
  if (!linhas.length) return []
  const ids = (f: (l: LinhaChamadoBruta) => number | null) => [...new Set(linhas.map(f).filter((x): x is number => x != null))]

  const [clientes, produtos, setores, responsaveis] = await Promise.all([
    adm.from("clientes").select("id, nome").in("id", ids((l) => l.cliente_id)),
    adm.from("produtos").select("id, nome").in("id", ids((l) => l.produto_id)),
    // Todos (são poucos): o nome do subsetor leva o do pai ("Suporte › Receptivo")
    adm.from("setores").select(SELECT_SETOR),
    adm.from("usuarios_internos").select("id, nome").in("id", ids((l) => l.responsavel_id)),
  ])
  const [c, p, s, r] = [mapa(clientes.data), mapa(produtos.data), nomesSetores(setores.data ?? []), mapa(responsaveis.data)]

  return linhas.map((l) => ({
    ...l,
    cliente: c.get(l.cliente_id) ?? "—",
    produto: p.get(l.produto_id) ?? "—",
    setor: s.get(l.setor_id) ?? "—",
    responsavel: l.responsavel_id ? (r.get(l.responsavel_id) ?? "—") : null,
    vencimento: proximoVencimento(l),
  }))
}

/** Ordem da fila: prioridade (menor ordem = mais urgente) e vencimento mais próximo. */
export function ordenarPorPrioridade<T extends LinhaChamado>(linhas: T[]) {
  return [...linhas].sort((a, b) => {
    const pa = a.prioridades?.ordem ?? Number.MAX_SAFE_INTEGER
    const pb = b.prioridades?.ordem ?? Number.MAX_SAFE_INTEGER
    if (pa !== pb) return pa - pb
    return (a.vencimento ?? "9999").localeCompare(b.vencimento ?? "9999")
  })
}

/** Rótulos das situações de SLA (tabela de domínio). */
export async function rotulosSla(atd: Atd) {
  const { data } = await atd.from("situacoes_sla").select("codigo, nome").order("ordem")
  return Object.fromEntries((data ?? []).map((s) => [s.codigo, s.nome])) as Record<string, string>
}

/**
 * Colunas opcionais das tabelas de chamados (lista, painel e cards
 * personalizados). "Chamado" (protocolo + assunto) aparece sempre.
 */
export const COLUNAS_CHAMADO = [
  "cliente",
  "status",
  "prioridade",
  "sla",
  "responsavel",
  "setor",
  "produto",
  "categoria",
  "aberto_em",
  "atualizado_em",
] as const
export type ColunaChamado = (typeof COLUNAS_CHAMADO)[number]

export const ROTULO_COLUNA: Record<ColunaChamado, string> = {
  cliente: "Cliente",
  status: "Status",
  prioridade: "Prioridade",
  sla: "SLA",
  responsavel: "Responsável",
  setor: "Setor",
  produto: "Produto",
  categoria: "Categoria",
  aberto_em: "Aberto em",
  atualizado_em: "Atualizado em",
}

export const COLUNAS_PADRAO: ColunaChamado[] = ["cliente", "status", "prioridade", "sla", "responsavel"]

export function ehColuna(v: string): v is ColunaChamado {
  return (COLUNAS_CHAMADO as readonly string[]).includes(v)
}

/** Chaves de filtro aceitas pela lista e pelos cards (mesmos nomes da URL). */
export const CHAVES_FILTRO = [
  "comp",
  "status",
  "setor",
  "cliente",
  "produto",
  "categoria",
  "prioridade",
  "resp",
  "sla",
  "de",
  "ate",
  "q",
  "ordem",
] as const
export type ChaveFiltro = (typeof CHAVES_FILTRO)[number]
export type FiltrosChamado = Partial<Record<ChaveFiltro | "pagina", string>>

/** Valores especiais dos filtros (Radix Select não aceita valor vazio). */
export const TODOS = "todos"
export const ABERTOS = "abertos"
export const EU = "eu"
export const NINGUEM = "nenhum"

/** Converte para a query string da lista (/app/chamados?...). */
export function filtrosParaBusca(f: FiltrosChamado) {
  const p = new URLSearchParams()
  for (const chave of CHAVES_FILTRO) {
    const v = f[chave]
    if (v && (v !== TODOS || chave === "comp")) p.set(chave, v)
  }
  return p.toString()
}

/**
 * Filtro com várias opções e negação, num texto só (URL e jsonb dos cards):
 *   "3"      é 3
 *   "3,4"    é 3 ou 4
 *   "!3,4"   não é 3 nem 4
 */
export type ValorFiltro = { negar: boolean; valores: string[] }

export function lerValor(v: string | undefined | null): ValorFiltro {
  if (!v || v === TODOS) return { negar: false, valores: [] }
  const negar = v.startsWith("!")
  const valores = (negar ? v.slice(1) : v)
    .split(",")
    .map((x) => x.trim())
    .filter((x) => x && x !== TODOS)
  return { negar, valores: [...new Set(valores)] }
}

export function montarValor({ negar, valores }: ValorFiltro): string | undefined {
  if (!valores.length) return undefined
  return `${negar ? "!" : ""}${valores.join(",")}`
}

/** Comportamentos que "Em aberto" representa (todos menos concluído e cancelado). */
export const COMPORTAMENTOS_ABERTOS = ["novo", "em_andamento", "aguardando_solicitante", "aguardando_terceiro"]

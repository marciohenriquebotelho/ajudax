import "server-only"

import { addDays, format, parseISO } from "date-fns"
import { fromZonedTime } from "date-fns-tz"

import type { Opcao } from "@/components/formulario"
import {
  ABERTOS,
  COMPORTAMENTOS_ABERTOS,
  EU,
  lerValor,
  NINGUEM,
  TODOS,
  type FiltrosChamado,
} from "@/lib/colunas-chamados"
import { SELECT_LISTA } from "@/lib/chamados"
import { filhosPorSetor, SELECT_SETOR, setoresParaOpcoes } from "@/lib/setores"
import type { schemas } from "@/lib/supabase/schemas"

type Adm = ReturnType<typeof schemas>["adm"]
type Atd = ReturnType<typeof schemas>["atd"]

const ID = /^\d+$/
const DATA = /^\d{4}-\d{2}-\d{2}$/
/** Códigos das tabelas de domínio (evita injetar texto livre no filtro). */
const CODIGO = /^[a-z_]+$/
/** Lista no formato do PostgREST: (1,2,3) */
const lista = (v: (string | number)[]) => `(${v.join(",")})`

/** Lê os filtros conhecidos de searchParams (ou do jsonb salvo num card). */
export function lerFiltros(origem: Record<string, unknown>): FiltrosChamado {
  const f: FiltrosChamado = {}
  for (const [k, v] of Object.entries(origem)) {
    if (typeof v === "string" && v && (v !== TODOS || k === "comp")) (f as Record<string, string>)[k] = v
  }
  return f
}

/** Chamados em que o usuário é corresponsável (para "meus chamados"). */
/** Subsetores de cada setor principal: filtrar pelo pai inclui os filhos. */
export async function carregarSubsetores(adm: Adm) {
  const { data } = await adm.from("setores").select(SELECT_SETOR)
  return filhosPorSetor(data ?? [])
}

export async function idsCorresponsavel(atd: Atd, usuarioId: number) {
  const { data } = await atd.from("chamado_responsaveis").select("chamado_id").eq("usuario_id", usuarioId)
  return (data ?? []).map((r) => r.chamado_id)
}

/**
 * Consulta de atendimento.chamados (colunas das listas) com os filtros de
 * interface aplicados. Quem pode ver o quê continua sendo decidido pelo RLS.
 * Quem chama acrescenta .range() ou .limit().
 */
export function consultarChamados(
  atd: Atd,
  f: FiltrosChamado,
  ctx: { usuarioId: number; fuso: string; corresponsavel: number[]; subsetores?: Map<number, number[]> },
  opcoes?: { contar?: boolean }
) {
  let q = atd.from("chamados").select(SELECT_LISTA, opcoes?.contar ? { count: "exact" } : undefined)

  // Comportamento: "Em aberto" (padrão) é um atalho para os não encerrados
  const comp = lerValor(f.comp ?? ABERTOS)
  const codigos = [...new Set(comp.valores.flatMap((v) => (v === ABERTOS ? COMPORTAMENTOS_ABERTOS : [v])))].filter((v) => CODIGO.test(v))
  if (codigos.length) {
    q = comp.negar ? q.not("comportamento", "in", lista(codigos)) : q.in("comportamento", codigos)
  }

  for (const [chave, coluna] of [
    ["status", "status_id"],
    ["setor", "setor_id"],
    ["cliente", "cliente_id"],
    ["produto", "produto_id"],
    ["categoria", "categoria_id"],
    ["prioridade", "prioridade_id"],
  ] as const) {
    const { negar, valores } = lerValor(f[chave])
    let ids = valores.filter((v) => ID.test(v)).map(Number)
    // Setor principal vale também pelos subsetores
    if (chave === "setor" && ctx.subsetores) ids = [...new Set(ids.flatMap((id) => [id, ...(ctx.subsetores!.get(id) ?? [])]))]
    if (ids.length) q = negar ? q.not(coluna, "in", lista(ids)) : q.in(coluna, ids)
  }

  // Responsável: ids, "eu" (principal ou corresponsável) e "sem responsável"
  const resp = lerValor(f.resp)
  if (resp.valores.length) {
    const ids = resp.valores.filter((v) => ID.test(v)).map(Number)
    const eu = resp.valores.includes(EU)
    const ninguem = resp.valores.includes(NINGUEM)
    if (eu) ids.push(ctx.usuarioId)
    if (!resp.negar) {
      const condicoes = [
        ids.length && `responsavel_id.in.${lista(ids)}`,
        eu && ctx.corresponsavel.length && `id.in.${lista(ctx.corresponsavel)}`,
        ninguem && "responsavel_id.is.null",
      ].filter(Boolean)
      if (condicoes.length) q = q.or(condicoes.join(","))
    } else {
      // "Diferente de": chamados sem responsável continuam aparecendo, salvo se excluídos
      if (ids.length) q = ninguem ? q.not("responsavel_id", "in", lista(ids)) : q.or(`responsavel_id.is.null,responsavel_id.not.in.${lista(ids)}`)
      else if (ninguem) q = q.not("responsavel_id", "is", null)
      if (eu && ctx.corresponsavel.length) q = q.not("id", "in", lista(ctx.corresponsavel))
    }
  }

  const sla = lerValor(f.sla)
  const situacoes = sla.valores.filter((v) => CODIGO.test(v))
  if (situacoes.length) q = sla.negar ? q.not("situacao_sla", "in", lista(situacoes)) : q.in("situacao_sla", situacoes)

  if (f.de && DATA.test(f.de)) q = q.gte("aberto_em", fromZonedTime(`${f.de}T00:00:00`, ctx.fuso).toISOString())
  if (f.ate && DATA.test(f.ate)) {
    const diaSeguinte = format(addDays(parseISO(f.ate), 1), "yyyy-MM-dd")
    q = q.lt("aberto_em", fromZonedTime(`${diaSeguinte}T00:00:00`, ctx.fuso).toISOString())
  }

  const termo = f.q?.replace(/[,()"]/g, " ").trim()
  if (termo) q = q.or(`numero.ilike."%${termo}%",busca.wfts(portuguese)."${termo}"`)

  return f.ordem === "recentes"
    ? q.order("atualizado_em", { ascending: false })
    : q.order("vence_resolucao_em", { ascending: true, nullsFirst: false })
}

/** Opções dos selects de filtro (lista de chamados e editor de cards). */
export async function carregarOpcoesFiltro(adm: Adm, atd: Atd, usuarioId: number) {
  const [status, comportamentos, setores, clientes, produtos, categorias, prioridades, equipe, situacoes] =
    await Promise.all([
      atd.from("status").select("id, nome, cor").order("ordem"),
      atd.from("comportamentos_status").select("codigo, nome").order("ordem"),
      adm.from("setores").select(SELECT_SETOR),
      adm.from("clientes").select("id, nome").eq("ativo", true).order("nome"),
      adm.from("produtos").select("id, nome").order("nome"),
      atd.from("categorias").select("id, nome").order("ordem"),
      atd.from("prioridades").select("id, nome, cor").order("ordem"),
      adm.from("usuarios_internos").select("id, nome").eq("ativo", true).order("nome"),
      atd.from("situacoes_sla").select("codigo, nome").order("ordem"),
    ])
  const op = (l: { id: number; nome: string; cor?: string }[] | null): Opcao[] =>
    (l ?? []).map((x) => ({ valor: String(x.id), rotulo: x.nome, cor: x.cor }))
  return {
    status: op(status.data),
    comportamentos: [
      { valor: ABERTOS, rotulo: "Em aberto" },
      ...(comportamentos.data ?? []).map((c) => ({ valor: c.codigo, rotulo: c.nome })),
    ],
    setores: op(setoresParaOpcoes(setores.data ?? [])),
    clientes: op(clientes.data),
    produtos: op(produtos.data),
    categorias: op(categorias.data),
    prioridades: op(prioridades.data),
    responsaveis: [
      { valor: EU, rotulo: "Eu" },
      { valor: NINGUEM, rotulo: "Sem responsável" },
      ...op(equipe.data).filter((o) => o.valor !== String(usuarioId)),
    ],
    situacoes: (situacoes.data ?? []).map((s) => ({ valor: s.codigo, rotulo: s.nome })),
  }
}
export type OpcoesFiltro = Awaited<ReturnType<typeof carregarOpcoesFiltro>>

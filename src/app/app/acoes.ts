"use server"

import { refresh } from "next/cache"
import { z } from "zod"

import { mensagemErro, primeiroErro, type ResultadoAcao } from "@/lib/acoes"
import { CHAVES_FILTRO, COLUNAS_CHAMADO, TODOS } from "@/lib/colunas-chamados"
import { contextoInterno } from "@/lib/contexto"
import { exigirSessao } from "@/lib/sessao"
import { criarClienteServidor } from "@/lib/supabase/server"

/** Disponível/indisponível. Ao voltar, o banco puxa a fila dos setores do atendente. */
export async function alterarDisponibilidade(disponivel: boolean): Promise<{ erro?: string }> {
  await exigirSessao("interno")
  const supabase = await criarClienteServidor()
  const { error } = await supabase.rpc("definir_disponibilidade", { p_disponivel: disponivel })
  if (error) return { erro: error.message }
  return {}
}

// ---------------------------------------------------------------------------
// Painel personalizável: cards do próprio usuário (o RLS garante o dono)

const esquemaCard = z.object({
  id: z.number().int().positive().optional(),
  nome: z.string().trim().min(1, "Dê um nome ao card.").max(60, "Use até 60 caracteres."),
  filtros: z.partialRecord(z.enum(CHAVES_FILTRO), z.string().max(200)),
  colunas: z.array(z.enum(COLUNAS_CHAMADO)).max(COLUNAS_CHAMADO.length),
})

export async function salvarCardPainel(dados: z.input<typeof esquemaCard>): Promise<ResultadoAcao> {
  const { sessao, atd } = await contextoInterno()
  const valido = esquemaCard.safeParse(dados)
  if (!valido.success) return { erro: primeiroErro(valido.error) }
  const { id, nome, filtros, colunas } = valido.data
  // "todos" só tem sentido no comportamento (o padrão dele é "em aberto")
  const limpos = Object.fromEntries(Object.entries(filtros).filter(([k, v]) => v && (v !== TODOS || k === "comp")))

  if (id) {
    const { error } = await atd.from("paineis_cards").update({ nome, filtros: limpos, colunas }).eq("id", id)
    if (error) return { erro: mensagemErro(error) }
  } else {
    const { data: ultimo } = await atd.from("paineis_cards").select("ordem").order("ordem", { ascending: false }).limit(1).maybeSingle()
    const { error } = await atd.from("paineis_cards").insert({
      empresa_id: sessao.empresaId,
      usuario_id: sessao.usuarioId,
      nome,
      filtros: limpos,
      colunas,
      ordem: (ultimo?.ordem ?? 0) + 10,
    })
    if (error) return { erro: mensagemErro(error) }
  }
  refresh()
  return { ok: id ? "Card atualizado." : "Card adicionado ao painel." }
}

export async function excluirCardPainel(id: number): Promise<ResultadoAcao> {
  const { atd } = await contextoInterno()
  const { error } = await atd.from("paineis_cards").delete().eq("id", id)
  if (error) return { erro: mensagemErro(error) }
  refresh()
  return { ok: "Card removido do painel." }
}

/** Troca a posição do card com o vizinho de cima (-1) ou de baixo (+1). */
export async function moverCardPainel(id: number, direcao: -1 | 1): Promise<ResultadoAcao> {
  const { atd } = await contextoInterno()
  const { data: cards, error } = await atd.from("paineis_cards").select("id, ordem").order("ordem").order("id")
  if (error) return { erro: mensagemErro(error) }
  const i = cards.findIndex((c) => c.id === id)
  const j = i + direcao
  if (i < 0 || j < 0 || j >= cards.length) return {}
  // Renumera em passos de 10 já com a troca feita
  const novaOrdem = [...cards]
  ;[novaOrdem[i], novaOrdem[j]] = [novaOrdem[j], novaOrdem[i]]
  for (const [pos, c] of novaOrdem.entries()) {
    const ordem = (pos + 1) * 10
    if (c.ordem !== ordem) {
      const { error: e } = await atd.from("paineis_cards").update({ ordem }).eq("id", c.id)
      if (e) return { erro: mensagemErro(e) }
    }
  }
  refresh()
  return {}
}

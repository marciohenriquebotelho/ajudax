"use server"

import { refresh } from "next/cache"
import type { PostgrestError } from "@supabase/supabase-js"
import { z } from "zod"

import { mensagemErro, primeiroErro, type ResultadoAcao } from "@/lib/acoes"
import { contextoInterno } from "@/lib/contexto"

// Todas as escritas em chamados passam pelas RPCs de `atendimento`; elas
// validam permissão e regra de negócio e devolvem erros em português.

function concluir(error: PostgrestError | null, ok: string, padrao: string): ResultadoAcao {
  if (error) return { erro: mensagemErro(error, padrao) }
  refresh()
  return { ok }
}

const anexos = z
  .array(
    z.object({
      caminho: z.string().min(1),
      nome: z.string().min(1).max(255),
      tamanho: z.number().int().positive().max(10 * 1024 * 1024, "Anexo acima de 10 MB."),
      tipo: z.string(),
    })
  )
  .max(20, "Envie no máximo 20 anexos por vez.")

const motivoObrigatorio = (msg: string) => z.string().trim().min(1, msg).max(2000, "Use até 2000 caracteres.")
const motivoOpcional = z.string().trim().max(2000, "Use até 2000 caracteres.")

const esquemaResposta = z.object({
  corpo: z.string().trim().min(1, "Escreva a mensagem.").max(20000, "Mensagem muito longa."),
  interna: z.boolean(),
  anexos,
})

export async function responderInterno(
  chamadoId: number,
  dados: z.input<typeof esquemaResposta>
): Promise<ResultadoAcao> {
  const { atd } = await contextoInterno()
  const valido = esquemaResposta.safeParse(dados)
  if (!valido.success) return { erro: primeiroErro(valido.error) }
  const { error } = await atd.rpc("responder_chamado", {
    p_chamado: chamadoId,
    p_corpo: valido.data.corpo,
    p_interna: valido.data.interna,
    p_anexos: valido.data.anexos,
  })
  return concluir(error, valido.data.interna ? "Nota interna registrada." : "Resposta enviada ao solicitante.", "Não foi possível enviar.")
}

export async function alterarStatus(chamadoId: number, statusId: number, motivo: string): Promise<ResultadoAcao> {
  const { atd } = await contextoInterno()
  const m = motivoOpcional.safeParse(motivo)
  if (!m.success) return { erro: primeiroErro(m.error) }
  const { error } = await atd.rpc("alterar_status", {
    p_chamado: chamadoId,
    p_status: statusId,
    p_motivo: m.data || undefined,
  })
  return concluir(error, "Status alterado.", "Não foi possível alterar o status.")
}

export async function alterarPrioridade(chamadoId: number, prioridadeId: number): Promise<ResultadoAcao> {
  const { atd } = await contextoInterno()
  const { error } = await atd.rpc("alterar_prioridade", { p_chamado: chamadoId, p_prioridade: prioridadeId })
  return concluir(error, "Prioridade alterada.", "Não foi possível alterar a prioridade.")
}

export async function reclassificar(chamadoId: number, categoriaId: number, motivo: string): Promise<ResultadoAcao> {
  const { atd } = await contextoInterno()
  const m = motivoObrigatorio("Informe o motivo da reclassificação.").safeParse(motivo)
  if (!m.success) return { erro: primeiroErro(m.error) }
  const { error } = await atd.rpc("reclassificar_chamado", {
    p_chamado: chamadoId,
    p_categoria: categoriaId,
    p_motivo: m.data,
  })
  return concluir(error, "Chamado reclassificado. Prazos recalculados desde a abertura.", "Não foi possível reclassificar.")
}

export async function reatribuir(chamadoId: number, atendenteId: number, motivo: string): Promise<ResultadoAcao> {
  const { atd } = await contextoInterno()
  const m = motivoOpcional.safeParse(motivo)
  if (!m.success) return { erro: primeiroErro(m.error) }
  const { error } = await atd.rpc("reatribuir_chamado", {
    p_chamado: chamadoId,
    p_atendente: atendenteId,
    p_motivo: m.data || undefined,
  })
  return concluir(error, "Responsável alterado.", "Não foi possível reatribuir.")
}

/** "Assumir" da fila = reatribuir para si mesmo. */
export async function assumir(chamadoId: number): Promise<ResultadoAcao> {
  const { sessao, atd } = await contextoInterno()
  const { error } = await atd.rpc("reatribuir_chamado", {
    p_chamado: chamadoId,
    p_atendente: sessao.usuarioId,
    p_motivo: "Assumido pelo atendente",
  })
  return concluir(error, "Chamado assumido.", "Não foi possível assumir o chamado.")
}

export async function transferir(chamadoId: number, setorId: number, motivo: string): Promise<ResultadoAcao> {
  const { atd } = await contextoInterno()
  const m = motivoOpcional.safeParse(motivo)
  if (!m.success) return { erro: primeiroErro(m.error) }
  const { error } = await atd.rpc("transferir_setor", {
    p_chamado: chamadoId,
    p_setor: setorId,
    p_motivo: m.data || undefined,
  })
  return concluir(error, "Chamado transferido. Ele entra na distribuição do novo setor.", "Não foi possível transferir.")
}

export async function bloquearReabertura(chamadoId: number, motivo: string): Promise<ResultadoAcao> {
  const { atd } = await contextoInterno()
  const m = motivoObrigatorio("Informe o motivo do bloqueio.").safeParse(motivo)
  if (!m.success) return { erro: primeiroErro(m.error) }
  const { error } = await atd.rpc("bloquear_reabertura", { p_chamado: chamadoId, p_motivo: m.data })
  return concluir(error, "Reabertura bloqueada.", "Não foi possível bloquear a reabertura.")
}

export async function cancelarInterno(chamadoId: number, motivo: string): Promise<ResultadoAcao> {
  const { atd } = await contextoInterno()
  const m = motivoObrigatorio("Informe o motivo do cancelamento.").safeParse(motivo)
  if (!m.success) return { erro: primeiroErro(m.error) }
  const { error } = await atd.rpc("cancelar_chamado", { p_chamado: chamadoId, p_motivo: m.data })
  return concluir(error, "Chamado cancelado.", "Não foi possível cancelar.")
}

// ---------------------------------------------------------------------------
// Abrir chamado em nome do cliente

const esquemaAbertura = z.object({
  solicitante: z.number({ error: "Escolha o solicitante." }).int().positive("Escolha o solicitante."),
  canal: z.number({ error: "Escolha o canal." }).int().positive("Escolha o canal."),
  produto: z.number({ error: "Escolha o produto." }).int().positive("Escolha o produto."),
  categoria: z.number({ error: "Escolha a categoria." }).int().positive("Escolha a categoria."),
  prioridade: z.number().int().positive().nullable(),
  assunto: z.string().trim().min(3, "O assunto precisa de pelo menos 3 caracteres.").max(200, "Use até 200 caracteres."),
  descricao: z.string().trim().min(1, "Descreva a solicitação."),
  anexos,
})

export async function abrirEmNomeDoCliente(dados: z.input<typeof esquemaAbertura>): Promise<ResultadoAcao<string>> {
  const { atd } = await contextoInterno()
  const valido = esquemaAbertura.safeParse(dados)
  if (!valido.success) return { erro: primeiroErro(valido.error) }
  const d = valido.data

  const { data, error } = await atd.rpc("abrir_chamado", {
    p_produto: d.produto,
    p_categoria: d.categoria,
    p_assunto: d.assunto,
    p_descricao: d.descricao,
    p_prioridade: d.prioridade ?? undefined,
    p_anexos: d.anexos,
    p_solicitante: d.solicitante,
    p_canal: d.canal,
  })
  if (error || !data) return { erro: mensagemErro(error, "Não foi possível abrir o chamado.") }
  refresh()
  return { ok: `Chamado ${data.numero} aberto. O solicitante recebe o protocolo por e-mail.`, dados: data.numero }
}

// ---------------------------------------------------------------------------
// Corresponsáveis (o principal continua em chamados.responsavel_id)

export async function adicionarResponsavel(chamadoId: number, atendenteId: number): Promise<ResultadoAcao> {
  const { atd } = await contextoInterno()
  const { error } = await atd.rpc("adicionar_responsavel", { p_chamado: chamadoId, p_atendente: atendenteId })
  return concluir(error, "Responsável adicionado ao chamado.", "Não foi possível adicionar o responsável.")
}

export async function removerResponsavel(chamadoId: number, atendenteId: number): Promise<ResultadoAcao> {
  const { atd } = await contextoInterno()
  const { error } = await atd.rpc("remover_responsavel", { p_chamado: chamadoId, p_atendente: atendenteId })
  return concluir(error, "Corresponsável removido.", "Não foi possível remover o responsável.")
}

/** Mensagem pública enviada por engano: vira nota interna (o solicitante deixa de ver). */
export async function converterEmNotaInterna(mensagemId: number): Promise<ResultadoAcao> {
  const { atd } = await contextoInterno()
  const { error } = await atd.rpc("converter_em_nota_interna", { p_mensagem: mensagemId })
  return concluir(error, "Mensagem convertida em nota interna. O solicitante não a vê mais.", "Não foi possível converter a mensagem.")
}

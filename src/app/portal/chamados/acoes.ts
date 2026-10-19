"use server"

import { refresh } from "next/cache"
import { z } from "zod"

import { mensagemErro, primeiroErro, type ResultadoAcao } from "@/lib/acoes"
import { contextoPortal } from "@/lib/contexto"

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

const esquemaAbertura = z.object({
  produto: z.number({ error: "Escolha o produto." }).int().positive("Escolha o produto."),
  categoria: z.number({ error: "Escolha a categoria." }).int().positive("Escolha a categoria."),
  prioridade: z.number().int().positive().nullable(),
  assunto: z.string().trim().min(3, "O assunto precisa de pelo menos 3 caracteres.").max(200, "Use até 200 caracteres."),
  descricao: z.string().trim().min(1, "Descreva o problema."),
  relacionado: z.number().int().positive().nullable(),
  anexos,
})

export async function abrirChamadoPortal(dados: z.input<typeof esquemaAbertura>): Promise<ResultadoAcao<string>> {
  const { atd } = await contextoPortal()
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
    p_relacionado: d.relacionado ?? undefined,
  })
  if (error || !data) return { erro: mensagemErro(error, "Não foi possível abrir o chamado.") }
  refresh()
  return { ok: `Chamado ${data.numero} aberto. Guarde este número.`, dados: data.numero }
}

const esquemaResposta = z.object({
  corpo: z.string().trim().min(1, "Escreva a mensagem.").max(20000, "Mensagem muito longa."),
  anexos,
})

export async function responderPortal(
  chamadoId: number,
  dados: { corpo: string; anexos: z.input<typeof anexos> }
): Promise<ResultadoAcao> {
  const { atd } = await contextoPortal()
  const valido = esquemaResposta.safeParse(dados)
  if (!valido.success) return { erro: primeiroErro(valido.error) }

  const { error } = await atd.rpc("responder_chamado", {
    p_chamado: chamadoId,
    p_corpo: valido.data.corpo,
    p_interna: false,
    p_anexos: valido.data.anexos,
  })
  if (error) return { erro: mensagemErro(error, "Não foi possível enviar a mensagem.") }
  refresh()
  return { ok: "Mensagem enviada." }
}

const esquemaAvaliacao = z.object({
  nota: z.number().int().min(1, "Escolha uma nota de 1 a 5.").max(5),
  comentario: z.string().trim().max(2000, "Use até 2000 caracteres."),
})

export async function avaliarPortal(chamadoId: number, dados: z.input<typeof esquemaAvaliacao>): Promise<ResultadoAcao> {
  const { atd } = await contextoPortal()
  const valido = esquemaAvaliacao.safeParse(dados)
  if (!valido.success) return { erro: primeiroErro(valido.error) }

  const { error } = await atd.rpc("avaliar_chamado", {
    p_chamado: chamadoId,
    p_nota: valido.data.nota,
    p_comentario: valido.data.comentario || undefined,
  })
  if (error) return { erro: mensagemErro(error, "Não foi possível registrar a avaliação.") }
  refresh()
  return { ok: "Obrigado pela avaliação!" }
}

const motivo = z.string().trim().min(1, "Conte o motivo.").max(2000, "Use até 2000 caracteres.")

export async function reabrirPortal(chamadoId: number, texto: string): Promise<ResultadoAcao> {
  const { atd } = await contextoPortal()
  const valido = motivo.safeParse(texto)
  if (!valido.success) return { erro: primeiroErro(valido.error) }

  const { error } = await atd.rpc("reabrir_chamado", { p_chamado: chamadoId, p_motivo: valido.data })
  if (error) return { erro: mensagemErro(error, "Não foi possível reabrir o chamado.") }
  refresh()
  return { ok: "Chamado reaberto. A equipe foi avisada." }
}

export async function cancelarPortal(chamadoId: number, texto: string): Promise<ResultadoAcao> {
  const { atd } = await contextoPortal()
  const { error } = await atd.rpc("cancelar_chamado", {
    p_chamado: chamadoId,
    p_motivo: texto.trim() || undefined,
  })
  if (error) return { erro: mensagemErro(error, "Não foi possível cancelar o chamado.") }
  refresh()
  return { ok: "Chamado cancelado." }
}

"use server"

import { refresh } from "next/cache"
import { z } from "zod"

import { mensagemErro, primeiroErro, type ResultadoAcao } from "@/lib/acoes"
import { LIMITE_ANEXO_BYTES } from "@/lib/arquivos"
import { contextoInterno, obterFuso } from "@/lib/contexto"
import { BUCKET_FROTA, deCampoDataHora } from "@/lib/frota"

// ---------------------------------------------------------------------
// Veículos
// ---------------------------------------------------------------------

const esquemaVeiculo = z.object({
  id: z.number().int().positive().optional(),
  placa: z
    .string()
    .trim()
    .min(1, "Informe a placa.")
    .max(10, "Use até 10 caracteres.")
    .transform((v) => v.toUpperCase().replace(/[\s-]/g, "")),
  modelo: z.string().trim().min(1, "Informe o modelo.").max(120, "Use até 120 caracteres."),
  marca: z.string().trim().max(60, "Use até 60 caracteres.").transform((v) => v || null),
  ano: z.number().int().min(1900, "Ano inválido.").max(2100, "Ano inválido.").nullable(),
  cor: z.string().trim().max(40, "Use até 40 caracteres.").transform((v) => v || null),
  renavam: z.string().trim().max(20, "Use até 20 caracteres.").transform((v) => v || null),
  proprio: z.boolean(),
  ativo: z.boolean(),
  tipo: z.enum(["carro", "moto", "outro"]).nullable(),
  chassi: z.string().trim().max(30, "Use até 30 caracteres.").transform((v) => v || null),
  km_atual: z.number().int().min(0, "Km inválido.").nullable(),
  valor_custo: z.number().min(0, "Valor inválido.").nullable(),
  rastreador_url: z.string().trim().max(500, "URL muito longa.").transform((v) => v || null),
  observacoes: z.string().trim().max(2000, "Use até 2000 caracteres.").transform((v) => v || null),
  status: z.enum(["disponivel", "em_uso", "aguardando_conferencia", "manutencao", "sinistro", "inativo"]),
  foto_caminho: z.string().nullable(),
})

export async function salvarVeiculo(
  dados: z.input<typeof esquemaVeiculo>
): Promise<ResultadoAcao<{ placa: string; proprio: boolean }>> {
  const { sessao, frt } = await contextoInterno()
  const valido = esquemaVeiculo.safeParse(dados)
  if (!valido.success) return { erro: primeiroErro(valido.error) }
  const { id, ...campos } = valido.data

  const { error } = id
    ? await frt.from("veiculos").update(campos).eq("id", id)
    : await frt.from("veiculos").insert({ ...campos, empresa_id: sessao.empresaId })
  if (error) {
    if (error.code === "23505") return { erro: "Já existe um veículo com essa placa." }
    return { erro: mensagemErro(error) }
  }
  refresh()
  return {
    ok: id ? "Veículo atualizado." : "Veículo cadastrado.",
    dados: { placa: campos.placa, proprio: campos.proprio },
  }
}

export async function excluirVeiculo(id: number): Promise<ResultadoAcao> {
  const { frt } = await contextoInterno()
  // O banco recusa quando há vistorias vinculadas; nesse caso, inative o veículo.
  const { error, count } = await frt.from("veiculos").delete({ count: "exact" }).eq("id", id)
  if (error) return { erro: mensagemErro(error, "Não foi possível excluir. Se houver vistorias, inative o veículo.") }
  if (!count) return { erro: "Registro não encontrado." }
  refresh()
  return { ok: "Veículo excluído." }
}

// ---------------------------------------------------------------------
// Vistorias (trâmite inicial e vistoria de viagem)
// ---------------------------------------------------------------------

const simNao = z.enum(["", "sim", "nao"])
const texto = (max: number) => z.string().trim().max(max, `Use até ${max} caracteres.`)
const km = z.number().int().min(0, "O odômetro não pode ser negativo.").nullable()

const esquemaVistoria = z
  .object({
    id: z.number().int().positive().optional(),
    tipo: z.enum(["inicial", "viagem"]),
    veiculoId: z.number().int().positive("Escolha o veículo."),
    // saída
    motoristaId: z.number().int().positive().nullable(),
    ocupacao: texto(120),
    retiradaEm: z.string(),
    municipio: texto(120),
    odometroInicial: km,
    documentoRegular: simNao,
    chamadoNumero: texto(30),
    /** Edição de ficha cujo chamado o usuário não enxerga: mantém o vínculo. */
    chamadoOculto: z.boolean().optional(),
    obsRetirada: texto(4000),
    // conferência
    gestorId: z.number().int().positive().nullable(),
    analiseEm: z.string(),
    devolvidoEm: z.string(),
    situacaoCondizente: simNao,
    odometroFinal: km,
    aptoProxima: simNao,
    combustivelAdequado: simNao,
    obsEntrega: texto(4000),
    // checklist e fotos
    avaliacoes: z.array(
      z.object({
        item: z.string().min(1),
        situacao: z.enum(["regular", "alterado"]),
        observacao: texto(500),
      })
    ),
    novasFotos: z
      .array(
        z.object({
          caminho: z.string().min(1),
          nome: z.string().min(1).max(255),
          tamanho: z.number().int().positive().max(LIMITE_ANEXO_BYTES, "Foto acima de 10 MB."),
          tipo: z.string(),
          item: z.string().nullable().optional(),
        })
      )
      .max(30, "Envie no máximo 30 fotos por vez."),
    removerFotos: z.array(z.number().int().positive()),
  })
  .superRefine((v, ctx) => {
    const falta = (msg: string) => ctx.addIssue({ code: "custom", message: msg })
    if (v.tipo === "viagem") {
      // Retirada: a conferência (gestor, devolução, odômetro final) é feita na tela separada.
      if (!v.motoristaId) falta("Escolha o motorista.")
      if (!v.retiradaEm) falta("Informe a data e hora da retirada.")
      if (v.odometroInicial == null) falta("Informe o odômetro inicial.")
    } else if (!v.gestorId) {
      falta("Escolha o responsável pelo trâmite inicial.")
    }
    if (v.odometroInicial != null && v.odometroFinal != null && v.odometroFinal < v.odometroInicial) {
      falta("O odômetro final não pode ser menor que o inicial.")
    }
    if (v.avaliacoes.some((a) => a.situacao === "alterado" && !a.observacao)) {
      falta("Descreva o que está alterado em cada item marcado como Alterado.")
    }
  })

export type DadosVistoria = z.input<typeof esquemaVistoria>

const vazioParaNulo = (v: string) => v || null
const simNaoBool = (v: "" | "sim" | "nao") => (v === "" ? null : v === "sim")

export async function salvarVistoria(dados: DadosVistoria): Promise<ResultadoAcao<{ id: number }>> {
  const { sessao, supabase, frt, atd } = await contextoInterno()
  const valido = esquemaVistoria.safeParse(dados)
  if (!valido.success) return { erro: primeiroErro(valido.error) }
  const v = valido.data
  const fuso = await obterFuso()

  // Veículo: precisa ser próprio (alugado não faz vistoria)
  const { data: veiculo } = await frt.from("veiculos").select("id, proprio, ativo").eq("id", v.veiculoId).maybeSingle()
  if (!veiculo) return { erro: "Veículo não encontrado." }
  if (!veiculo.proprio) return { erro: "Veículo alugado não passa por vistoria." }

  // Chamado vinculado (pelo número, ex.: HD-10482)
  let chamadoId: number | null = null
  const numero = v.chamadoNumero.toUpperCase().replace(/\s/g, "")
  if (v.tipo === "viagem" && numero) {
    const { data: chamado } = await atd
      .from("chamados")
      .select("id")
      .eq("empresa_id", sessao.empresaId)
      .eq("numero", numero)
      .maybeSingle()
    if (!chamado) return { erro: `Chamado ${numero} não encontrado (ou sem acesso).` }
    chamadoId = chamado.id
  }

  const viagem = v.tipo === "viagem"
  const manterChamado = Boolean(v.id && v.chamadoOculto && !numero)
  const campos = {
    veiculo_id: v.veiculoId,
    motorista_id: viagem ? v.motoristaId : null,
    ocupacao: viagem ? vazioParaNulo(v.ocupacao) : null,
    retirada_em: viagem ? deCampoDataHora(v.retiradaEm, fuso) : null,
    municipio_visitado: viagem ? vazioParaNulo(v.municipio) : null,
    odometro_inicial: v.odometroInicial,
    documento_regular: viagem ? simNaoBool(v.documentoRegular) : null,
    ...(manterChamado ? {} : { chamado_id: chamadoId }),
    obs_retirada: vazioParaNulo(v.obsRetirada),
    gestor_id: v.gestorId,
    analise_em: deCampoDataHora(v.analiseEm, fuso),
    devolvido_em: viagem ? deCampoDataHora(v.devolvidoEm, fuso) : null,
    situacao_condizente: viagem ? simNaoBool(v.situacaoCondizente) : null,
    odometro_final: viagem ? v.odometroFinal : null,
    apto_proxima: viagem ? simNaoBool(v.aptoProxima) : null,
    combustivel_adequado: viagem ? simNaoBool(v.combustivelAdequado) : null,
    obs_entrega: viagem ? vazioParaNulo(v.obsEntrega) : null,
  }

  // 1. A ficha
  const novo = !v.id
  let vistoriaId: number
  if (v.id) {
    const { error, count } = await frt.from("vistorias").update(campos, { count: "exact" }).eq("id", v.id)
    if (error) return { erro: mensagemErro(error) }
    if (!count) return { erro: "Vistoria não encontrada." }
    vistoriaId = v.id
  } else {
    const { data, error } = await frt
      .from("vistorias")
      .insert({ ...campos, tipo: v.tipo, empresa_id: sessao.empresaId })
      .select("id")
      .single()
    if (error) {
      if (error.code === "23505") return { erro: "Este veículo já tem trâmite inicial registrado." }
      return { erro: mensagemErro(error) }
    }
    vistoriaId = data.id
  }

  // Numa ficha nova, qualquer falha seguinte desfaz o registro inteiro
  async function falhar(msg: string): Promise<ResultadoAcao<{ id: number }>> {
    if (novo) {
      await frt.from("vistorias").delete().eq("id", vistoriaId)
      if (v.novasFotos.length) await supabase.storage.from(BUCKET_FROTA).remove(v.novasFotos.map((f) => f.caminho))
    }
    return { erro: msg }
  }

  // 2. Checklist (regravado por inteiro)
  if (!novo) {
    const { error } = await frt.from("vistoria_avaliacoes").delete().eq("vistoria_id", vistoriaId)
    if (error) return falhar(mensagemErro(error, "Não foi possível salvar o checklist."))
  }
  if (v.avaliacoes.length) {
    const { error } = await frt.from("vistoria_avaliacoes").insert(
      v.avaliacoes.map((a) => ({
        vistoria_id: vistoriaId,
        item_codigo: a.item,
        situacao: a.situacao,
        observacao: a.situacao === "alterado" ? a.observacao || null : null,
      }))
    )
    if (error) return falhar(mensagemErro(error, "Não foi possível salvar o checklist."))
  }

  // 3. Fotos novas
  if (v.novasFotos.length) {
    const { data: claims } = await supabase.auth.getClaims()
    const { error } = await frt.from("anexos").insert(
      v.novasFotos.map((f) => ({
        empresa_id: sessao.empresaId,
        vistoria_id: vistoriaId,
        veiculo_id: v.tipo === "inicial" ? v.veiculoId : null,
        caminho: f.caminho,
        nome_arquivo: f.nome,
        tamanho_bytes: f.tamanho,
        tipo_mime: f.tipo || null,
        item_codigo: f.item ?? null,
        enviado_por: claims?.claims?.sub ?? null,
      }))
    )
    if (error) return falhar(mensagemErro(error, "Não foi possível salvar as fotos."))
  }

  // 4. Fotos removidas (só na edição)
  if (!novo && v.removerFotos.length) {
    const { data: removidas } = await frt
      .from("anexos")
      .delete()
      .eq("vistoria_id", vistoriaId)
      .in("id", v.removerFotos)
      .select("caminho")
    if (removidas?.length) await supabase.storage.from(BUCKET_FROTA).remove(removidas.map((f) => f.caminho))
  }

  refresh()
  return {
    ok: novo ? (v.tipo === "inicial" ? "Trâmite inicial registrado." : "Vistoria registrada.") : "Vistoria atualizada.",
    dados: { id: vistoriaId },
  }
}

export async function excluirVistoria(id: number): Promise<ResultadoAcao> {
  const { supabase, frt } = await contextoInterno()
  const { data: fotos } = await frt.from("anexos").select("caminho").eq("vistoria_id", id)
  const { error, count } = await frt.from("vistorias").delete({ count: "exact" }).eq("id", id)
  if (error) return { erro: mensagemErro(error, "Não foi possível excluir a vistoria.") }
  if (!count) return { erro: "Vistoria não encontrada." }
  if (fotos?.length) await supabase.storage.from(BUCKET_FROTA).remove(fotos.map((f) => f.caminho))
  refresh()
  return { ok: "Vistoria excluída." }
}

// ---------------------------------------------------------------------
// Manutenções
// ---------------------------------------------------------------------

const esquemaManutencao = z.object({
  id: z.number().int().positive().optional(),
  veiculoId: z.number().int().positive("Veículo inválido."),
  tipo: z.enum(["preventiva", "corretiva", "revisao", "troca_oleo", "pneus", "outro"]),
  descricao: z.string().trim().min(1, "Descreva a manutenção.").max(500, "Use até 500 caracteres."),
  data: z.string().min(1, "Informe a data."),
  km: z.number().int().min(0, "Km inválido.").nullable(),
  valor: z.number().min(0, "Valor inválido.").nullable(),
  fornecedor: z.string().trim().max(120, "Use até 120 caracteres.").transform((v) => v || null),
  obs: z.string().trim().max(2000, "Use até 2000 caracteres.").transform((v) => v || null),
})

export async function salvarManutencao(
  dados: z.input<typeof esquemaManutencao>
): Promise<ResultadoAcao> {
  const { sessao, frt } = await contextoInterno()
  const valido = esquemaManutencao.safeParse(dados)
  if (!valido.success) return { erro: primeiroErro(valido.error) }
  const { id, veiculoId, ...campos } = valido.data
  const linha = { ...campos, veiculo_id: veiculoId }

  const { error } = id
    ? await frt.from("manutencoes").update(linha).eq("id", id)
    : await frt.from("manutencoes").insert({ ...linha, empresa_id: sessao.empresaId })
  if (error) return { erro: mensagemErro(error) }
  refresh()
  return { ok: id ? "Manutenção atualizada." : "Manutenção registrada." }
}

export async function excluirManutencao(id: number): Promise<ResultadoAcao> {
  const { frt } = await contextoInterno()
  const { error, count } = await frt.from("manutencoes").delete({ count: "exact" }).eq("id", id)
  if (error) return { erro: mensagemErro(error) }
  if (!count) return { erro: "Registro não encontrado." }
  refresh()
  return { ok: "Manutenção excluída." }
}

// ---------------------------------------------------------------------
// Multas
// ---------------------------------------------------------------------

const esquemaMulta = z.object({
  id: z.number().int().positive().optional(),
  veiculoId: z.number().int().positive("Veículo inválido."),
  motorista_id: z.number().int().positive().nullable(),
  descricao: z.string().trim().min(1, "Descreva a multa.").max(500, "Use até 500 caracteres."),
  data_infracao: z.string().transform((v) => v || null),
  valor: z.number().min(0, "Valor inválido.").nullable(),
  pontos: z.number().int().min(0).max(7, "Pontos de 0 a 7.").nullable(),
  situacao: z.enum(["pendente", "paga", "em_recurso", "cancelada"]),
  vencimento: z.string().transform((v) => v || null),
  obs: z.string().trim().max(2000, "Use até 2000 caracteres.").transform((v) => v || null),
})

export async function salvarMulta(dados: z.input<typeof esquemaMulta>): Promise<ResultadoAcao> {
  const { sessao, frt } = await contextoInterno()
  const valido = esquemaMulta.safeParse(dados)
  if (!valido.success) return { erro: primeiroErro(valido.error) }
  const { id, veiculoId, ...campos } = valido.data
  const linha = { ...campos, veiculo_id: veiculoId }

  const { error } = id
    ? await frt.from("multas").update(linha).eq("id", id)
    : await frt.from("multas").insert({ ...linha, empresa_id: sessao.empresaId })
  if (error) return { erro: mensagemErro(error) }
  refresh()
  return { ok: id ? "Multa atualizada." : "Multa registrada." }
}

export async function excluirMulta(id: number): Promise<ResultadoAcao> {
  const { frt } = await contextoInterno()
  const { error, count } = await frt.from("multas").delete({ count: "exact" }).eq("id", id)
  if (error) return { erro: mensagemErro(error) }
  if (!count) return { erro: "Registro não encontrado." }
  refresh()
  return { ok: "Multa excluída." }
}

// ---------------------------------------------------------------------
// Vistoria de viagem em 3 etapas: Retirada → Devolução → Conferência
// ---------------------------------------------------------------------

type Ctx = Awaited<ReturnType<typeof contextoInterno>>

const esquemaFotoChk = z.object({
  caminho: z.string().min(1),
  nome: z.string().min(1).max(255),
  tamanho: z.number().int().positive().max(LIMITE_ANEXO_BYTES, "Foto acima de 10 MB."),
  tipo: z.string(),
  item: z.string().nullable().optional(),
})
const esquemaAvaliacaoChk = z.object({
  item: z.string(),
  situacao: z.enum(["regular", "alterado"]),
  observacao: z.string(),
})

/** Regrava o checklist (uma fase) e as fotos daquela fase. Erro → mensagem. */
async function gravarChecklistFase(
  ctx: Ctx,
  vistoriaId: number,
  fase: "retirada" | "devolucao",
  avaliacoes: z.infer<typeof esquemaAvaliacaoChk>[],
  novasFotos: z.infer<typeof esquemaFotoChk>[]
): Promise<string | null> {
  const { sessao, supabase, frt } = ctx

  const { error: eDel } = await frt
    .from("vistoria_avaliacoes")
    .delete()
    .eq("vistoria_id", vistoriaId)
    .eq("fase", fase)
  if (eDel) return mensagemErro(eDel, "Não foi possível salvar o checklist.")

  if (avaliacoes.length) {
    const { error } = await frt.from("vistoria_avaliacoes").insert(
      avaliacoes.map((a) => ({
        vistoria_id: vistoriaId,
        item_codigo: a.item,
        situacao: a.situacao,
        observacao: a.situacao === "alterado" ? a.observacao.trim() || null : null,
        fase,
      }))
    )
    if (error) return mensagemErro(error, "Não foi possível salvar o checklist.")
  }

  if (novasFotos.length) {
    const { data: claims } = await supabase.auth.getClaims()
    const { error } = await frt.from("anexos").insert(
      novasFotos.map((f) => ({
        empresa_id: sessao.empresaId,
        vistoria_id: vistoriaId,
        veiculo_id: null,
        caminho: f.caminho,
        nome_arquivo: f.nome,
        tamanho_bytes: f.tamanho,
        tipo_mime: f.tipo || null,
        item_codigo: f.item ?? null,
        fase,
        enviado_por: claims?.claims?.sub ?? null,
      }))
    )
    if (error) return mensagemErro(error, "Não foi possível salvar as fotos.")
  }
  return null
}

// --- Retirada -------------------------------------------------------

const esquemaRetirada = z
  .object({
    id: z.number().int().positive().optional(),
    veiculoId: z.number().int().positive("Escolha o veículo."),
    chamadoNumero: z.string(),
    chamadoOculto: z.boolean().optional(),
    retiradaEm: z.string().min(1, "Informe a data da retirada."),
    odometroInicial: z.number().int().min(0, "Odômetro inválido.").nullable(),
    motoristaId: z.number().int().positive().nullable(),
    obsRetirada: z.string(),
    avaliacoes: z.array(esquemaAvaliacaoChk),
    novasFotos: z.array(esquemaFotoChk).max(50),
  })
  .superRefine((v, ctx) => {
    if (!v.motoristaId) ctx.addIssue({ code: "custom", message: "Escolha o motorista." })
    if (v.odometroInicial == null) ctx.addIssue({ code: "custom", message: "Informe o odômetro inicial." })
    if (v.avaliacoes.some((a) => a.situacao === "alterado" && !a.observacao.trim())) {
      ctx.addIssue({ code: "custom", message: "Descreva cada item marcado como Alterado." })
    }
  })

export async function salvarRetirada(
  dados: z.input<typeof esquemaRetirada>
): Promise<ResultadoAcao<{ id: number }>> {
  const ctx = await contextoInterno()
  const { sessao, supabase, frt, atd } = ctx
  const fuso = await obterFuso()
  const valido = esquemaRetirada.safeParse(dados)
  if (!valido.success) return { erro: primeiroErro(valido.error) }
  const v = valido.data

  let chamadoId: number | null = null
  const numero = v.chamadoNumero.toUpperCase().replace(/\s/g, "")
  if (numero) {
    const { data: chamado } = await atd
      .from("chamados")
      .select("id")
      .eq("empresa_id", sessao.empresaId)
      .eq("numero", numero)
      .maybeSingle()
    if (!chamado) return { erro: `Chamado ${numero} não encontrado (ou sem acesso).` }
    chamadoId = chamado.id
  }
  const manterChamado = Boolean(v.id && v.chamadoOculto && !numero)

  const campos = {
    veiculo_id: v.veiculoId,
    motorista_id: v.motoristaId,
    retirada_em: deCampoDataHora(v.retiradaEm, fuso),
    odometro_inicial: v.odometroInicial,
    obs_retirada: vazioParaNulo(v.obsRetirada),
    ...(manterChamado ? {} : { chamado_id: chamadoId }),
  }

  const novo = !v.id
  let vistoriaId: number
  if (v.id) {
    const { error, count } = await frt.from("vistorias").update(campos, { count: "exact" }).eq("id", v.id)
    if (error) return { erro: mensagemErro(error) }
    if (!count) return { erro: "Vistoria não encontrada." }
    vistoriaId = v.id
  } else {
    const { data, error } = await frt
      .from("vistorias")
      .insert({ ...campos, tipo: "viagem", empresa_id: sessao.empresaId })
      .select("id")
      .single()
    if (error) return { erro: mensagemErro(error) }
    vistoriaId = data.id
  }

  const erroChk = await gravarChecklistFase(ctx, vistoriaId, "retirada", v.avaliacoes, v.novasFotos)
  if (erroChk) {
    if (novo) {
      await frt.from("vistorias").delete().eq("id", vistoriaId)
      if (v.novasFotos.length) await supabase.storage.from(BUCKET_FROTA).remove(v.novasFotos.map((f) => f.caminho))
    }
    return { erro: erroChk }
  }
  refresh()
  return { ok: novo ? "Retirada registrada." : "Retirada atualizada.", dados: { id: vistoriaId } }
}

// --- Devolução ------------------------------------------------------

const esquemaDevolucao = z
  .object({
    id: z.number().int().positive(),
    devolvidoEm: z.string().min(1, "Informe a data da devolução."),
    odometroFinal: z.number().int().min(0, "Odômetro inválido.").nullable(),
    avaliacoes: z.array(esquemaAvaliacaoChk),
    novasFotos: z.array(esquemaFotoChk).max(50),
  })
  .superRefine((v, ctx) => {
    if (v.odometroFinal == null) ctx.addIssue({ code: "custom", message: "Informe o odômetro final." })
    if (v.avaliacoes.some((a) => a.situacao === "alterado" && !a.observacao.trim())) {
      ctx.addIssue({ code: "custom", message: "Descreva cada item marcado como Alterado." })
    }
  })

export async function salvarDevolucao(
  dados: z.input<typeof esquemaDevolucao>
): Promise<ResultadoAcao<{ id: number }>> {
  const ctx = await contextoInterno()
  const { frt } = ctx
  const fuso = await obterFuso()
  const valido = esquemaDevolucao.safeParse(dados)
  if (!valido.success) return { erro: primeiroErro(valido.error) }
  const v = valido.data

  const { error, count } = await frt
    .from("vistorias")
    .update({ devolvido_em: deCampoDataHora(v.devolvidoEm, fuso), odometro_final: v.odometroFinal }, { count: "exact" })
    .eq("id", v.id)
  if (error) return { erro: mensagemErro(error) }
  if (!count) return { erro: "Vistoria não encontrada." }

  const erroChk = await gravarChecklistFase(ctx, v.id, "devolucao", v.avaliacoes, v.novasFotos)
  if (erroChk) return { erro: erroChk }
  refresh()
  return { ok: "Devolução registrada.", dados: { id: v.id } }
}

// --- Conferência ----------------------------------------------------

const esquemaConferencia = z.object({
  id: z.number().int().positive(),
  gestorId: z.number().int().positive().nullable(),
  analiseEm: z.string().min(1, "Informe a data da análise."),
  situacaoCondizente: z.boolean(),
  aptoProxima: z.boolean(),
  combustivelAdequado: z.boolean(),
})

export async function salvarConferencia(
  dados: z.input<typeof esquemaConferencia>
): Promise<ResultadoAcao> {
  const { frt } = await contextoInterno()
  const fuso = await obterFuso()
  const valido = esquemaConferencia.safeParse(dados)
  if (!valido.success) return { erro: primeiroErro(valido.error) }
  const v = valido.data
  if (!v.gestorId) return { erro: "Escolha o gestor." }

  const { error, count } = await frt
    .from("vistorias")
    .update(
      {
        gestor_id: v.gestorId,
        analise_em: deCampoDataHora(v.analiseEm, fuso),
        situacao_condizente: v.situacaoCondizente,
        apto_proxima: v.aptoProxima,
        combustivel_adequado: v.combustivelAdequado,
      },
      { count: "exact" }
    )
    .eq("id", v.id)
  if (error) return { erro: mensagemErro(error) }
  if (!count) return { erro: "Vistoria não encontrada." }
  refresh()
  return { ok: "Conferência registrada." }
}

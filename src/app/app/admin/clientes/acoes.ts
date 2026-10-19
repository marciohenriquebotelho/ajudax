"use server"

import { refresh } from "next/cache"
import { z } from "zod"

import { mensagemErro, primeiroErro, type ResultadoAcao } from "@/lib/acoes"
import { contextoAdmin } from "@/lib/contexto"
import { convidarUsuario, reenviarAcesso } from "@/lib/convites"
import { documentoValido, somenteDigitos } from "@/lib/documento"

const opcional = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Use até ${max} caracteres.`)
    .transform((v) => v || null)

const esquemaCliente = z.object({
  id: z.number().int().positive().optional(),
  nome: z.string().trim().min(1, "Informe o nome.").max(160, "Use até 160 caracteres."),
  documento: z
    .string()
    .trim()
    .refine(documentoValido, "CPF ou CNPJ inválido.")
    .transform((v) => somenteDigitos(v) || null),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .refine((v) => !v || z.email().safeParse(v).success, "Informe um e-mail válido.")
    .transform((v) => v || null),
  telefone: opcional(30),
  ativo: z.boolean(),
})

export async function salvarCliente(dados: z.input<typeof esquemaCliente>): Promise<ResultadoAcao<number>> {
  const { sessao, adm } = await contextoAdmin()
  const valido = esquemaCliente.safeParse(dados)
  if (!valido.success) return { erro: primeiroErro(valido.error) }
  const { id, ...campos } = valido.data

  if (id) {
    const { error } = await adm.from("clientes").update(campos).eq("id", id)
    if (error) return { erro: mensagemErro(error) }
    refresh()
    return { ok: "Cliente atualizado.", dados: id }
  }
  const { data, error } = await adm
    .from("clientes")
    .insert({ ...campos, empresa_id: sessao.empresaId })
    .select("id")
    .single()
  if (error) return { erro: mensagemErro(error) }
  refresh()
  return { ok: "Cliente criado.", dados: data.id }
}

// ---------------------------------------------------------------------------
// Produtos contratados

const esquemaProdutos = z.object({
  clienteId: z.number().int().positive(),
  produtos: z.array(z.number().int().positive()),
})

export async function salvarProdutosCliente(dados: z.input<typeof esquemaProdutos>): Promise<ResultadoAcao> {
  const { sessao, adm } = await contextoAdmin()
  const valido = esquemaProdutos.safeParse(dados)
  if (!valido.success) return { erro: primeiroErro(valido.error) }
  const { clienteId, produtos } = valido.data

  const { data: atuais, error: erroLeitura } = await adm
    .from("cliente_produtos")
    .select("produto_id")
    .eq("cliente_id", clienteId)
  if (erroLeitura) return { erro: mensagemErro(erroLeitura) }
  const jaTem = new Set(atuais.map((p) => p.produto_id))
  const remover = [...jaTem].filter((p) => !produtos.includes(p))
  const incluir = produtos.filter((p) => !jaTem.has(p))

  if (remover.length) {
    const { error } = await adm.from("cliente_produtos").delete().eq("cliente_id", clienteId).in("produto_id", remover)
    if (error) return { erro: mensagemErro(error) }
  }
  if (incluir.length) {
    const { error } = await adm
      .from("cliente_produtos")
      .insert(incluir.map((produto_id) => ({ empresa_id: sessao.empresaId, cliente_id: clienteId, produto_id })))
    if (error) return { erro: mensagemErro(error) }
  }
  refresh()
  return { ok: "Produtos contratados atualizados." }
}

// ---------------------------------------------------------------------------
// Política de SLA do cliente (null = usa a padrão)

export async function definirPoliticaCliente(clienteId: number, politicaId: number | null): Promise<ResultadoAcao> {
  const { sessao, atd } = await contextoAdmin()
  const { error } = politicaId
    ? await atd
        .from("cliente_politica_sla")
        .upsert(
          { empresa_id: sessao.empresaId, cliente_id: clienteId, politica_sla_id: politicaId },
          { onConflict: "cliente_id" }
        )
    : await atd.from("cliente_politica_sla").delete().eq("cliente_id", clienteId)
  if (error) return { erro: mensagemErro(error) }
  refresh()
  return { ok: politicaId ? "Política do cliente definida." : "O cliente passa a usar a política padrão." }
}

// ---------------------------------------------------------------------------
// Solicitantes

const baseSolicitante = {
  nome: z.string().trim().min(1, "Informe o nome.").max(120, "Use até 120 caracteres."),
  telefone: opcional(30),
  gerente: z.boolean(),
}

const esquemaConvite = z.object({
  ...baseSolicitante,
  clienteId: z.number().int().positive(),
  email: z.email("Informe um e-mail válido.").trim().toLowerCase(),
})

export async function convidarSolicitante(dados: z.input<typeof esquemaConvite>): Promise<ResultadoAcao> {
  const { sessao, adm } = await contextoAdmin()
  const valido = esquemaConvite.safeParse(dados)
  if (!valido.success) return { erro: primeiroErro(valido.error) }
  const d = valido.data

  // Confere pelo RLS que o cliente é da empresa antes de usar a service role
  const { data: cliente } = await adm.from("clientes").select("id, ativo").eq("id", d.clienteId).maybeSingle()
  if (!cliente) return { erro: "Cliente não encontrado." }
  if (!cliente.ativo) return { erro: "Ative o cliente antes de convidar solicitantes." }

  // Com senha padrão definida em Parâmetros, cria o acesso já com ela (sem e-mail)
  const { data: acesso } = await adm.from("parametros_acesso").select("senha_padrao_solicitante").maybeSingle()
  const senhaPadrao = acesso?.senha_padrao_solicitante ?? null

  const erro = await convidarUsuario(
    d.email,
    d.nome,
    async (admin, userId) => {
      const { error } = await admin.schema("administracao").from("solicitantes").insert({
        user_id: userId,
        empresa_id: sessao.empresaId,
        cliente_id: d.clienteId,
        nome: d.nome,
        email: d.email,
        telefone: d.telefone,
        gerente: d.gerente,
      })
      return error ? mensagemErro(error, "Não foi possível cadastrar o solicitante.") : null
    },
    senhaPadrao
  )
  if (erro) return { erro }
  refresh()
  return senhaPadrao
    ? { ok: `Solicitante cadastrado. Ele entra com ${d.email} e a senha padrão, e troca no primeiro acesso.` }
    : { ok: `Convite enviado para ${d.email}.` }
}

const esquemaEdicaoSolicitante = z.object({ ...baseSolicitante, id: z.number().int().positive(), ativo: z.boolean() })

export async function atualizarSolicitante(dados: z.input<typeof esquemaEdicaoSolicitante>): Promise<ResultadoAcao> {
  const { adm } = await contextoAdmin()
  const valido = esquemaEdicaoSolicitante.safeParse(dados)
  if (!valido.success) return { erro: primeiroErro(valido.error) }
  const { id, ...campos } = valido.data

  const { error } = await adm.from("solicitantes").update(campos).eq("id", id)
  if (error) return { erro: mensagemErro(error) }
  refresh()
  return { ok: "Solicitante atualizado." }
}

export async function reenviarConviteSolicitante(email: string): Promise<ResultadoAcao> {
  await contextoAdmin()
  const erro = await reenviarAcesso(email)
  return erro ? { erro } : { ok: `Acesso reenviado para ${email}.` }
}

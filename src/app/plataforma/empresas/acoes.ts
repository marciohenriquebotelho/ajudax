"use server"

import { refresh } from "next/cache"
import { z } from "zod"

import { exigirSessao } from "@/lib/sessao"
import { convidarUsuario } from "@/lib/convites"
import { criarClienteServidor } from "@/lib/supabase/server"

export type ResultadoAcao = { erro?: string; ok?: string; aviso?: string }

const slug = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9-]{3,40}$/, "Use de 3 a 40 caracteres: letras minúsculas, números e hífen.")
const prefixo = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9]{1,6}$/, "Use de 1 a 6 letras ou números.")
const nome = z.string().trim().min(1, "Informe o nome.")

const esquemaAdministrador = z.object({
  adminNome: nome,
  adminEmail: z.email("Informe um e-mail válido.").trim().toLowerCase(),
})

const esquemaNovaEmpresa = esquemaAdministrador.extend({ nome, slug, prefixo })

const esquemaEdicao = z.object({
  id: z.number().int().positive(),
  nome,
  prefixo,
  ativo: z.boolean(),
})

function primeiroErro(e: z.ZodError) {
  return e.issues[0]?.message ?? "Dados inválidos."
}

/** Convida o administrador e cria o cadastro interno (service role: o super admin não insere pelo RLS). */
function convidar(empresaId: number, adminNome: string, adminEmail: string) {
  return convidarUsuario(adminEmail, adminNome, async (admin, userId) => {
    const { error } = await admin.schema("administracao").from("usuarios_internos").insert({
      user_id: userId,
      empresa_id: empresaId,
      nome: adminNome,
      email: adminEmail,
      perfil: "administrador",
    })
    return error ? "Não foi possível cadastrar o administrador. Tente novamente." : null
  })
}

export async function criarEmpresa(dados: z.input<typeof esquemaNovaEmpresa>): Promise<ResultadoAcao> {
  await exigirSessao("super_admin")
  const valido = esquemaNovaEmpresa.safeParse(dados)
  if (!valido.success) return { erro: primeiroErro(valido.error) }
  const d = valido.data

  const supabase = await criarClienteServidor()
  const { data: empresaId, error } = await supabase
    .schema("administracao")
    .rpc("criar_empresa", { p_nome: d.nome, p_slug: d.slug, p_prefixo: d.prefixo })
  if (error) return { erro: error.message }

  const erroConvite = await convidar(empresaId, d.adminNome, d.adminEmail)
  refresh()
  if (erroConvite) {
    // A empresa já existe; o convite pode ser refeito pela lista.
    return { aviso: `Empresa criada, mas o convite falhou: ${erroConvite}` }
  }
  return { ok: `Empresa criada. Convite enviado para ${d.adminEmail}.` }
}

export async function convidarAdministrador(
  empresaId: number,
  dados: z.input<typeof esquemaAdministrador>
): Promise<ResultadoAcao> {
  await exigirSessao("super_admin")
  const valido = esquemaAdministrador.safeParse(dados)
  if (!valido.success) return { erro: primeiroErro(valido.error) }

  const erro = await convidar(empresaId, valido.data.adminNome, valido.data.adminEmail)
  if (erro) return { erro }
  refresh()
  return { ok: `Convite enviado para ${valido.data.adminEmail}.` }
}

export async function atualizarEmpresa(dados: z.input<typeof esquemaEdicao>): Promise<ResultadoAcao> {
  await exigirSessao("super_admin")
  const valido = esquemaEdicao.safeParse(dados)
  if (!valido.success) return { erro: primeiroErro(valido.error) }
  const d = valido.data

  const supabase = await criarClienteServidor()
  const { error } = await supabase.schema("administracao").rpc("atualizar_empresa", {
    p_empresa: d.id,
    p_nome: d.nome,
    p_prefixo: d.prefixo,
    p_ativo: d.ativo,
  })
  if (error) return { erro: error.message }
  refresh()
  return { ok: "Empresa atualizada." }
}

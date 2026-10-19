"use server"

import { refresh } from "next/cache"
import { z } from "zod"

import { mensagemErro, primeiroErro, type ResultadoAcao } from "@/lib/acoes"
import { contextoAdmin } from "@/lib/contexto"
import { REGRAS_DISTRIBUICAO, UNIDADES_TEMPO } from "@/lib/dominios"

const inteiro = (msg: string) => z.number({ error: msg }).int("Use um número inteiro.")

const esquema = z.object({
  regra_distribuicao: z.enum(REGRAS_DISTRIBUICAO, { error: "Escolha a regra de distribuição." }),
  dias_reabertura: inteiro("Informe os dias.").min(0, "Use 0 ou mais.").max(365, "Máximo de 365 dias."),
  aviso_sla_valor: inteiro("Informe a antecedência.").positive("A antecedência deve ser maior que zero."),
  aviso_sla_unidade: z.enum(UNIDADES_TEMPO, { error: "Escolha a unidade." }),
  prefixo_protocolo: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9]{1,6}$/, "Use de 1 a 6 letras ou números."),
})

export async function salvarParametros(dados: z.input<typeof esquema>): Promise<ResultadoAcao> {
  const { sessao, atd } = await contextoAdmin()
  const valido = esquema.safeParse(dados)
  if (!valido.success) return { erro: primeiroErro(valido.error) }

  const { error } = await atd.from("parametros_empresa").update(valido.data).eq("empresa_id", sessao.empresaId)
  if (error) return { erro: mensagemErro(error) }
  refresh()
  return { ok: "Parâmetros salvos." }
}

const esquemaSenhaPadrao = z.object({
  senha: z
    .string()
    .refine((v) => v === "" || (v.length >= 8 && v.length <= 72), "Use de 8 a 72 caracteres, ou deixe em branco."),
})

/** Senha padrão dos novos solicitantes. Em branco = volta a mandar convite por e-mail. */
export async function salvarSenhaPadrao(dados: z.input<typeof esquemaSenhaPadrao>): Promise<ResultadoAcao> {
  const { sessao, adm } = await contextoAdmin()
  const valido = esquemaSenhaPadrao.safeParse(dados)
  if (!valido.success) return { erro: primeiroErro(valido.error) }
  const senha = valido.data.senha || null

  const { error } = await adm.from("parametros_acesso").upsert({
    empresa_id: sessao.empresaId,
    senha_padrao_solicitante: senha,
    atualizado_em: new Date().toISOString(),
  })
  if (error) return { erro: mensagemErro(error) }
  refresh()
  return {
    ok: senha
      ? "Senha padrão salva. Os próximos solicitantes já entram com ela."
      : "Senha padrão removida. Os próximos solicitantes recebem convite por e-mail.",
  }
}

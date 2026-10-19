import "server-only"

import type { PostgrestError } from "@supabase/supabase-js"
import type { z } from "zod"

/** Retorno padrão das Server Actions: o cliente exibe como toast. */
export type ResultadoAcao<T = undefined> = { erro?: string; ok?: string; aviso?: string; dados?: T }

export function primeiroErro(e: z.ZodError) {
  return e.issues[0]?.message ?? "Dados inválidos."
}

/**
 * Mensagem para o usuário a partir de um erro do Supabase. As regras de
 * negócio (RPCs e triggers) já levantam exceções em português (P0001);
 * erros de constraint chegam em inglês e são traduzidos aqui.
 */
export function mensagemErro(error: PostgrestError | null | undefined, padrao = "Não foi possível salvar. Tente novamente.") {
  if (!error) return padrao
  switch (error.code) {
    case "P0001":
      return error.message
    case "23505":
      return "Já existe um cadastro com esses dados (nome ou e-mail repetido)."
    case "23503":
      return "Este registro está em uso por outros cadastros."
    case "23514":
      return "Algum valor está fora do permitido. Confira os campos."
    case "42501":
      return "Você não tem permissão para esta ação."
    case "PGRST116":
      return "Registro não encontrado."
    default:
      return padrao
  }
}

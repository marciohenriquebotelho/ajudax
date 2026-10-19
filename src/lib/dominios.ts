/**
 * Códigos das tabelas de domínio do sistema (globais e somente leitura).
 * A lógica compara por estes códigos; rótulos, descrições e cores vêm das
 * tabelas (não fixe textos na interface). Ao criar um código novo no banco,
 * acrescente aqui na mesma migration.
 */

export const PERFIS = ["atendente", "supervisor", "administrador"] as const
export type Perfil = (typeof PERFIS)[number]

export const COMPORTAMENTOS = [
  "novo",
  "em_andamento",
  "aguardando_solicitante",
  "aguardando_terceiro",
  "concluido",
  "cancelado",
] as const
export type Comportamento = (typeof COMPORTAMENTOS)[number]

export const SITUACOES_SLA = ["vencido", "proximo", "no_prazo", "pausado", "encerrado"] as const
export type SituacaoSla = (typeof SITUACOES_SLA)[number]

export const REGRAS_DISTRIBUICAO = ["menor_carga", "maior_tempo_sem_receber"] as const
export type RegraDistribuicao = (typeof REGRAS_DISTRIBUICAO)[number]

export const BASES_TEMPO_SLA = ["horario_comercial", "corrido"] as const
export type BaseTempoSla = (typeof BASES_TEMPO_SLA)[number]

export const UNIDADES_TEMPO = ["horas", "dias"] as const
export type UnidadeTempo = (typeof UNIDADES_TEMPO)[number]

export const TIPOS_EVENTO = [
  "criado",
  "status_alterado",
  "categoria_alterada",
  "prioridade_alterada",
  "setor_alterado",
  "responsavel_alterado",
  "mensagem_publica",
  "nota_interna",
  "primeira_resposta",
  "sla_vencido",
  "reaberto",
  "reabertura_bloqueada",
  "avaliado",
  "cancelado",
  "responsavel_adicionado",
  "responsavel_removido",
  "mensagem_ocultada",
] as const
export type TipoEvento = (typeof TIPOS_EVENTO)[number]

/** Tipo de sessão devolvido por administracao.meu_perfil() */
export const TIPOS_SESSAO = ["super_admin", "interno", "solicitante"] as const
export type TipoSessao = (typeof TIPOS_SESSAO)[number]

export function ehPerfil(valor: string | null | undefined): valor is Perfil {
  return PERFIS.includes(valor as Perfil)
}

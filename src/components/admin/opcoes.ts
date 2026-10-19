import type { Opcao } from "@/components/formulario"

/** Valor usado no Select quando o campo opcional fica vazio (Radix não aceita ""). */
export const NENHUM = "nenhum"

export function paraOpcao(valor: string): number | null {
  return valor === NENHUM ? null : Number(valor)
}

export function deOpcao(id: number | null | undefined): string {
  return id == null ? NENHUM : String(id)
}

/**
 * Opções de setor: os ativos, mais o atual (mesmo inativo) para não sumir
 * da edição. `vazio` adiciona a opção "nenhum" com o rótulo informado.
 */
export function opcoesSetor(
  setores: { id: number; nome: string; ativo: boolean }[],
  atual?: number | null,
  vazio?: string
): Opcao[] {
  const lista: Opcao[] = setores
    .filter((s) => s.ativo || s.id === atual)
    .map((s) => ({ valor: String(s.id), rotulo: s.ativo ? s.nome : `${s.nome} (inativo)` }))
  return vazio ? [{ valor: NENHUM, rotulo: vazio }, ...lista] : lista
}

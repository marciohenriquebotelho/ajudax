/**
 * Setores em dois níveis: setor principal (sem pai) e subsetores.
 * As regras de quem atende/vê ficam no banco (app.setores_relacionados);
 * aqui só ordenamos e nomeamos para as telas.
 */

/** Colunas para montar a árvore. */
export const SELECT_SETOR = "id, nome, ativo, setor_pai_id"

export type SetorBase = { id: number; nome: string; ativo?: boolean; setor_pai_id: number | null }

export type SetorNaArvore<T extends SetorBase> = T & {
  /** "Suporte › Receptivo" (ou só "Suporte" no setor principal). */
  nomeCompleto: string
  nivel: 0 | 1
}

/** Ordem de árvore: cada setor principal seguido dos subsetores, por nome. */
export function arvoreSetores<T extends SetorBase>(setores: T[]): SetorNaArvore<T>[] {
  const porNome = (a: T, b: T) => a.nome.localeCompare(b.nome, "pt-BR")
  const ids = new Set(setores.map((s) => s.id))
  // Subsetor cujo pai não veio na lista é tratado como principal
  const principais = setores.filter((s) => s.setor_pai_id == null || !ids.has(s.setor_pai_id)).sort(porNome)
  const resultado: SetorNaArvore<T>[] = []
  for (const p of principais) {
    resultado.push({ ...p, nomeCompleto: p.nome, nivel: 0 })
    for (const f of setores.filter((s) => s.setor_pai_id === p.id).sort(porNome)) {
      resultado.push({ ...f, nomeCompleto: `${p.nome} › ${f.nome}`, nivel: 1 })
    }
  }
  return resultado
}

/** id -> nome completo ("Suporte › Receptivo"). */
export function nomesSetores(setores: SetorBase[]) {
  return new Map(arvoreSetores(setores).map((s) => [s.id, s.nomeCompleto]))
}

/** id do setor principal -> ids dos subsetores (filtrar pelo pai soma os filhos). */
export function filhosPorSetor(setores: SetorBase[]) {
  const mapa = new Map<number, number[]>()
  for (const s of setores) {
    if (s.setor_pai_id != null) mapa.set(s.setor_pai_id, [...(mapa.get(s.setor_pai_id) ?? []), s.id])
  }
  return mapa
}

/** Para selects: nome completo no rótulo, na ordem da árvore. */
export function setoresParaOpcoes<T extends SetorBase>(setores: T[]) {
  return arvoreSetores(setores).map((s) => ({ ...s, nome: s.nomeCompleto }))
}

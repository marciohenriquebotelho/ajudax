"use client"

import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"

/** Marca um ou mais setores (ativos, mais os já vinculados). */
export function SeletorSetores({
  setores,
  valor,
  aoMudar,
  erro,
  ajuda,
}: {
  setores: { id: number; nome: string; ativo: boolean }[]
  valor: number[]
  aoMudar: (v: number[]) => void
  erro?: string
  ajuda?: string
}) {
  const visiveis = setores.filter((s) => s.ativo || valor.includes(s.id))
  return (
    <fieldset className="grid gap-2">
      <legend className="mb-2 text-sm font-medium">Setores</legend>
      {visiveis.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhum setor ativo cadastrado.</p>
      ) : (
        <div className="grid gap-2 sm:grid-cols-2">
          {visiveis.map((s) => (
            <Label key={s.id} className="flex items-center gap-2 rounded-md border p-2 font-normal">
              <Checkbox
                checked={valor.includes(s.id)}
                onCheckedChange={(marcado) =>
                  aoMudar(marcado ? [...valor, s.id] : valor.filter((id) => id !== s.id))
                }
              />
              {s.nome}
              {!s.ativo && <span className="text-xs text-muted-foreground">(inativo)</span>}
            </Label>
          ))}
        </div>
      )}
      {ajuda && !erro && <p className="text-xs text-muted-foreground">{ajuda}</p>}
      {erro && <p className="text-xs font-medium text-destructive">{erro}</p>}
    </fieldset>
  )
}

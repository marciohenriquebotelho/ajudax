"use client"

import * as React from "react"
import { Check, ChevronDown, Search, X } from "lucide-react"

import { PontoCor, type Opcao } from "@/components/formulario"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { lerValor, montarValor } from "@/lib/colunas-chamados"
import { cn } from "@/lib/utils"

/**
 * Filtro com várias opções e operador "é" / "não é".
 * O valor é texto no formato de lerValor/montarValor ("3,4" ou "!3,4");
 * undefined = sem filtro.
 */
export function FiltroMultiplo({
  rotulo,
  opcoes,
  valor,
  aoMudar,
  semFiltro = "Todos",
}: {
  rotulo: string
  opcoes: Opcao[]
  valor: string | undefined
  aoMudar: (v: string | undefined) => void
  semFiltro?: string
}) {
  const [busca, setBusca] = React.useState("")
  const { negar, valores } = lerValor(valor)
  const id = React.useId()

  const alterar = (novo: { negar?: boolean; valores?: string[] }) =>
    aoMudar(montarValor({ negar: novo.negar ?? negar, valores: novo.valores ?? valores }))

  const nomes = valores.map((v) => opcoes.find((o) => o.valor === v)?.rotulo ?? v)
  const resumo = !valores.length
    ? semFiltro
    : `${negar ? "não é " : ""}${nomes.length <= 2 ? nomes.join(", ") : `${nomes.slice(0, 2).join(", ")} +${nomes.length - 2}`}`
  const filtradas = busca
    ? opcoes.filter((o) => o.rotulo.toLowerCase().includes(busca.toLowerCase()))
    : opcoes

  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id} className="text-xs text-muted-foreground">
        {rotulo}
      </Label>
      <Popover onOpenChange={(a) => !a && setBusca("")}>
        <PopoverTrigger asChild>
          <button
            id={id}
            type="button"
            className={cn(
              "flex h-9 w-full items-center justify-between gap-2 rounded-md border bg-transparent px-3 text-left text-sm shadow-xs outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40",
              valores.length && (negar ? "border-destructive/50 text-destructive" : "border-primary/50 text-primary")
            )}
          >
            <span className="truncate">{resumo}</span>
            <ChevronDown className="size-4 shrink-0 opacity-50" />
          </button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-72 p-0">
          <div className="flex gap-1 border-b p-2" role="radiogroup" aria-label="Operador">
            {[
              { v: false, r: "É" },
              { v: true, r: "Não é (diferente de)" },
            ].map(({ v, r }) => (
              <button
                key={r}
                type="button"
                role="radio"
                aria-checked={negar === v}
                onClick={() => alterar({ negar: v })}
                className={cn(
                  "flex-1 rounded-md px-2 py-1 text-xs font-semibold",
                  negar === v ? (v ? "bg-perigo-suave text-red-700 dark:text-red-300" : "bg-secondary text-secondary-foreground") : "text-muted-foreground hover:bg-muted"
                )}
              >
                {r}
              </button>
            ))}
          </div>
          {opcoes.length > 8 && (
            <div className="relative border-b p-2">
              <Search className="pointer-events-none absolute top-1/2 left-4 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar" className="h-8 pl-7" aria-label={`Buscar em ${rotulo}`} />
            </div>
          )}
          <ul className="max-h-64 overflow-y-auto p-1">
            {filtradas.map((o) => {
              const marcado = valores.includes(o.valor)
              return (
                <li key={o.valor}>
                  <label className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-muted">
                    <Checkbox
                      checked={marcado}
                      onCheckedChange={(m) =>
                        alterar({ valores: m ? [...valores, o.valor] : valores.filter((v) => v !== o.valor) })
                      }
                    />
                    {o.cor && <PontoCor cor={o.cor} />}
                    <span className="truncate">{o.rotulo}</span>
                    {marcado && <Check className="ml-auto size-3.5 text-primary" />}
                  </label>
                </li>
              )
            })}
            {!filtradas.length && <li className="px-2 py-3 text-center text-xs text-muted-foreground">Nada encontrado</li>}
          </ul>
          {valores.length > 0 && (
            <div className="border-t p-1">
              <button
                type="button"
                onClick={() => aoMudar(undefined)}
                className="flex w-full items-center justify-center gap-1 rounded-md px-2 py-1.5 text-xs text-muted-foreground hover:bg-muted"
              >
                <X className="size-3.5" />
                Limpar ({semFiltro.toLowerCase()})
              </button>
            </div>
          )}
        </PopoverContent>
      </Popover>
    </div>
  )
}

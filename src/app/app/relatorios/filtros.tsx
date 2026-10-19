"use client"

import { useTransition } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { Loader2 } from "lucide-react"

import type { Opcao } from "@/components/formulario"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { cn } from "@/lib/utils"

const TODOS = "todos"

export function FiltrosRelatorio({
  de,
  ate,
  opcoes,
}: {
  de: string
  ate: string
  opcoes: { setores: Opcao[]; clientes: Opcao[]; produtos: Opcao[]; categorias: Opcao[]; atendentes: Opcao[] }
}) {
  const router = useRouter()
  const caminho = usePathname()
  const params = useSearchParams()
  const [pendente, iniciar] = useTransition()

  function alterar(chave: string, valor: string) {
    const novos = new URLSearchParams(params)
    if (!valor || valor === TODOS) novos.delete(chave)
    else novos.set(chave, valor)
    iniciar(() => router.replace(`${caminho}?${novos}`, { scroll: false }))
  }

  const filtro = (rotulo: string, chave: string, lista: Opcao[]) => {
    const valor = params.get(chave) ?? TODOS
    return (
      <Select value={valor} onValueChange={(v) => alterar(chave, v)}>
        <SelectTrigger aria-label={rotulo} className={cn("w-full bg-card", valor !== TODOS && "border-primary/50 text-primary")}>
          <span className="mr-1 shrink-0 text-xs text-muted-foreground">{rotulo}:</span>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={TODOS}>Todos</SelectItem>
          {lista.map((o) => (
            <SelectItem key={o.valor} value={o.valor}>
              {o.rotulo}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    )
  }

  return (
    <div className="grid gap-2 rounded-xl border border-border/70 bg-card p-3 sm:grid-cols-2 lg:grid-cols-4">
      <label className="flex items-center gap-2 rounded-md border bg-card px-3 text-sm">
        <span className="shrink-0 text-xs text-muted-foreground">De</span>
        <input type="date" value={de} max={ate} onChange={(e) => alterar("de", e.target.value)} className="h-9 min-w-0 flex-1 bg-transparent outline-none" />
      </label>
      <label className="flex items-center gap-2 rounded-md border bg-card px-3 text-sm">
        <span className="shrink-0 text-xs text-muted-foreground">Até</span>
        <input type="date" value={ate} min={de} onChange={(e) => alterar("ate", e.target.value)} className="h-9 min-w-0 flex-1 bg-transparent outline-none" />
      </label>
      {filtro("Setor", "setor", opcoes.setores)}
      {filtro("Atendente", "responsavel", opcoes.atendentes)}
      {filtro("Cliente", "cliente", opcoes.clientes)}
      {filtro("Produto", "produto", opcoes.produtos)}
      {filtro("Categoria", "categoria", opcoes.categorias)}
      {pendente && <Loader2 className="size-4 animate-spin self-center text-muted-foreground" aria-label="Carregando" />}
    </div>
  )
}

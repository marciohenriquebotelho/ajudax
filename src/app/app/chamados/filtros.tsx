"use client"

import { useState, useTransition } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { Loader2, Search, SlidersHorizontal, X } from "lucide-react"

import type { Opcao } from "@/components/formulario"
import { PontoCor } from "@/components/formulario"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { cn } from "@/lib/utils"
import { lerValor } from "@/lib/colunas-chamados"
import type { OpcoesFiltro } from "@/lib/filtros-chamados"
import { CHAVES_FILTRO, TODOS } from "./constantes"

function descreverValor(valor: string, opcoes: Opcao[]) {
  const { negar, valores } = lerValor(valor)
  const nomes = valores.map((v) => opcoes.find((o) => o.valor === v)?.rotulo ?? v).join(", ")
  return negar ? `não é ${nomes}` : nomes
}

function Filtro({
  rotulo,
  chave,
  opcoes,
  valor,
  aoMudar,
  todos = "Todos",
}: {
  rotulo: string
  chave: string
  opcoes: Opcao[]
  valor: string
  aoMudar: (chave: string, valor: string) => void
  todos?: string
}) {
  return (
    <Select value={valor} onValueChange={(v) => aoMudar(chave, v)}>
      <SelectTrigger
        aria-label={rotulo}
        className={cn("w-full bg-card", valor !== TODOS && "border-primary/50 text-primary")}
      >
        <span className="mr-1 shrink-0 text-xs text-muted-foreground">{rotulo}:</span>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={TODOS}>{todos}</SelectItem>
        {valor !== TODOS && !opcoes.some((o) => o.valor === valor) && (
          // Vários valores ou "diferente de" (vindos de um card do painel)
          <SelectItem value={valor}>{descreverValor(valor, opcoes)}</SelectItem>
        )}
        {opcoes.map((o) => (
          <SelectItem key={o.valor} value={o.valor}>
            {o.cor && <PontoCor cor={o.cor} />}
            {o.rotulo}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

export function FiltrosChamados({ opcoes, padraoComportamento }: { opcoes: OpcoesFiltro; padraoComportamento: string }) {
  const router = useRouter()
  const caminho = usePathname()
  const params = useSearchParams()
  const [pendente, iniciar] = useTransition()
  const [busca, setBusca] = useState(params.get("q") ?? "")
  const [maisFiltros, setMaisFiltros] = useState(false)

  function navegar(novos: URLSearchParams) {
    novos.delete("pagina")
    iniciar(() => router.replace(`${caminho}?${novos}`, { scroll: false }))
  }

  function alterar(chave: string, valor: string) {
    const novos = new URLSearchParams(params)
    if (valor === TODOS && chave !== "comp") novos.delete(chave)
    else novos.set(chave, valor)
    navegar(novos)
  }

  const valor = (chave: string, padrao = TODOS) => params.get(chave) ?? padrao
  const ativos = CHAVES_FILTRO.filter((c) => c !== "q" && params.has(c)).length

  return (
    <div className="space-y-3 rounded-xl border border-border/70 bg-card p-3">
      <div className="flex flex-col gap-2 sm:flex-row">
        <form
          role="search"
          className="flex flex-1 gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            const novos = new URLSearchParams(params)
            if (busca.trim()) novos.set("q", busca.trim())
            else novos.delete("q")
            navegar(novos)
          }}
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Protocolo, assunto ou descrição"
              aria-label="Buscar chamados"
              className="pl-8"
            />
          </div>
          <Button type="submit" variant="outline">
            Buscar
          </Button>
        </form>
        <div className="flex gap-2">
          <Button type="button" variant="outline" onClick={() => setMaisFiltros((v) => !v)} aria-expanded={maisFiltros}>
            <SlidersHorizontal />
            Filtros{ativos > 0 && ` (${ativos})`}
          </Button>
          {(ativos > 0 || params.has("q")) && (
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setBusca("")
                navegar(new URLSearchParams())
              }}
            >
              <X />
              Limpar
            </Button>
          )}
          {pendente && <Loader2 className="size-4 animate-spin self-center text-muted-foreground" aria-label="Carregando" />}
        </div>
      </div>

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <Filtro
          rotulo="Comportamento"
          chave="comp"
          opcoes={opcoes.comportamentos}
          valor={valor("comp", padraoComportamento)}
          aoMudar={alterar}
        />
        <Filtro rotulo="Responsável" chave="resp" opcoes={opcoes.responsaveis} valor={valor("resp")} aoMudar={alterar} />
        <Filtro rotulo="SLA" chave="sla" opcoes={opcoes.situacoes} valor={valor("sla")} aoMudar={alterar} />
        <Filtro rotulo="Setor" chave="setor" opcoes={opcoes.setores} valor={valor("setor")} aoMudar={alterar} />
      </div>

      {maisFiltros && (
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <Filtro rotulo="Status" chave="status" opcoes={opcoes.status} valor={valor("status")} aoMudar={alterar} />
          <Filtro rotulo="Prioridade" chave="prioridade" opcoes={opcoes.prioridades} valor={valor("prioridade")} aoMudar={alterar} />
          <Filtro rotulo="Cliente" chave="cliente" opcoes={opcoes.clientes} valor={valor("cliente")} aoMudar={alterar} />
          <Filtro rotulo="Produto" chave="produto" opcoes={opcoes.produtos} valor={valor("produto")} aoMudar={alterar} />
          <Filtro rotulo="Categoria" chave="categoria" opcoes={opcoes.categorias} valor={valor("categoria")} aoMudar={alterar} />
          <label className="flex items-center gap-2 rounded-md border bg-card px-3 text-sm">
            <span className="shrink-0 text-xs text-muted-foreground">Aberto de</span>
            <input
              type="date"
              value={params.get("de") ?? ""}
              onChange={(e) => alterar("de", e.target.value || TODOS)}
              className="h-9 min-w-0 flex-1 bg-transparent outline-none"
            />
          </label>
          <label className="flex items-center gap-2 rounded-md border bg-card px-3 text-sm">
            <span className="shrink-0 text-xs text-muted-foreground">até</span>
            <input
              type="date"
              value={params.get("ate") ?? ""}
              onChange={(e) => alterar("ate", e.target.value || TODOS)}
              className="h-9 min-w-0 flex-1 bg-transparent outline-none"
            />
          </label>
          <Filtro
            rotulo="Ordem"
            chave="ordem"
            opcoes={[{ valor: "recentes", rotulo: "Atualizados recentemente" }]}
            valor={valor("ordem")}
            todos="Vencimento mais próximo"
            aoMudar={alterar}
          />
        </div>
      )}
    </div>
  )
}

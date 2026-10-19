"use client"

import { useState } from "react"
import { ArrowDown, ArrowUp, Pencil, Plus, Trash2 } from "lucide-react"

import { Campo } from "@/components/campo"
import { FiltroMultiplo } from "@/components/filtro-multiplo"
import { BotaoSalvar, Confirmar, Modal, PontoCor, useAcao, type Opcao } from "@/components/formulario"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { DialogFooter } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  ABERTOS,
  COLUNAS_CHAMADO,
  COLUNAS_PADRAO,
  ROTULO_COLUNA,
  TODOS,
  type ChaveFiltro,
  type ColunaChamado,
  type FiltrosChamado,
} from "@/lib/colunas-chamados"
import type { OpcoesFiltro } from "@/lib/filtros-chamados"
import { cn } from "@/lib/utils"
import { excluirCardPainel, moverCardPainel, salvarCardPainel } from "./acoes"

export type CardPainel = { id: number; nome: string; filtros: FiltrosChamado; colunas: ColunaChamado[] }

function SelectFiltro({
  rotulo,
  valor,
  aoMudar,
  opcoes,
  todos = "Todos",
}: {
  rotulo: string
  valor: string
  aoMudar: (v: string) => void
  opcoes: Opcao[]
  todos?: string
}) {
  return (
    <div className="grid gap-1.5">
      <Label className="text-xs text-muted-foreground">{rotulo}</Label>
      <Select value={valor} onValueChange={aoMudar}>
        <SelectTrigger className={cn("w-full", valor !== TODOS && "border-primary/50")} aria-label={rotulo}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={TODOS}>{todos}</SelectItem>
          {opcoes.map((o) => (
            <SelectItem key={o.valor} value={o.valor}>
              {o.cor && <PontoCor cor={o.cor} />}
              {o.rotulo}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}

/** Cria ou edita um card do painel: nome, filtros dos chamados e colunas. */
/** Sem `card`, cria um novo: `compacto` mostra um botão; senão, a caixa tracejada de convite. */
export function EditorCard({ opcoes, card, compacto = false }: { opcoes: OpcoesFiltro; card?: CardPainel; compacto?: boolean }) {
  const [aberto, setAberto] = useState(false)
  const [nome, setNome] = useState("")
  const [filtros, setFiltros] = useState<FiltrosChamado>({})
  const [colunas, setColunas] = useState<ColunaChamado[]>(COLUNAS_PADRAO)
  const [erro, setErro] = useState<string>()
  const { pendente, executar } = useAcao()

  function abrir(a: boolean) {
    setAberto(a)
    if (a) {
      setNome(card?.nome ?? "")
      setFiltros({ comp: ABERTOS, ...card?.filtros })
      setColunas(card?.colunas.length ? card.colunas : COLUNAS_PADRAO)
      setErro(undefined)
    }
  }

  const valor = (chave: ChaveFiltro, padrao = TODOS) => filtros[chave] ?? padrao
  const definir = (chave: ChaveFiltro) => (v: string) => setFiltros((f) => ({ ...f, [chave]: v }))
  const multi = (chave: ChaveFiltro) => (v: string | undefined) =>
    setFiltros((f) => {
      const novo = { ...f }
      if (v) novo[chave] = v
      else delete novo[chave]
      return novo
    })

  function salvar(e: React.FormEvent) {
    e.preventDefault()
    if (!nome.trim()) {
      setErro("Dê um nome ao card.")
      return
    }
    executar(
      () =>
        salvarCardPainel({
          id: card?.id,
          nome,
          filtros,
          // Mantém a ordem canônica das colunas
          colunas: COLUNAS_CHAMADO.filter((c) => colunas.includes(c)),
        }),
      () => setAberto(false)
    )
  }

  return (
    <Modal
      aberto={aberto}
      aoMudar={abrir}
      titulo={card ? "Editar card" : "Novo card no painel"}
      descricao="Escolha quais chamados aparecem e quais informações a tabela mostra. Só você vê os seus cards."
      className="sm:max-w-2xl"
      gatilho={
        card ? (
          <Button variant="ghost" size="icon" className="size-7" aria-label={`Editar o card ${card.nome}`}>
            <Pencil />
          </Button>
        ) : compacto ? (
          <Button variant="outline" size="sm">
            <Plus />
            Novo card
          </Button>
        ) : (
          <button
            type="button"
            className="flex w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border bg-card/40 px-6 py-8 text-muted-foreground transition-colors hover:border-primary/50 hover:text-primary focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none"
          >
            <span className="flex size-10 items-center justify-center rounded-full bg-secondary text-primary">
              <Plus className="size-5" />
            </span>
            <span className="font-semibold">Criar meu primeiro card</span>
            <span className="text-xs">Monte um card com os chamados que você quer acompanhar (ex.: urgentes de um cliente)</span>
          </button>
        )
      }
    >
      <form onSubmit={salvar} className="grid gap-5" noValidate>
        <Campo
          rotulo="Nome do card"
          placeholder="Ex.: Urgentes da Prefeitura"
          maxLength={60}
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          erro={erro}
        />

        <fieldset className="grid gap-3">
          <legend className="mb-1 text-sm font-semibold">Filtros dos chamados</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <FiltroMultiplo
              rotulo="Comportamento"
              opcoes={opcoes.comportamentos}
              valor={filtros.comp}
              aoMudar={(v) => setFiltros((f) => ({ ...f, comp: v ?? TODOS }))}
            />
            <FiltroMultiplo rotulo="Responsável" opcoes={opcoes.responsaveis} valor={filtros.resp} aoMudar={multi("resp")} />
            <FiltroMultiplo rotulo="Situação de SLA" opcoes={opcoes.situacoes} valor={filtros.sla} aoMudar={multi("sla")} />
            <FiltroMultiplo rotulo="Status" opcoes={opcoes.status} valor={filtros.status} aoMudar={multi("status")} />
            <FiltroMultiplo rotulo="Prioridade" opcoes={opcoes.prioridades} valor={filtros.prioridade} aoMudar={multi("prioridade")} />
            <FiltroMultiplo rotulo="Setor" opcoes={opcoes.setores} valor={filtros.setor} aoMudar={multi("setor")} />
            <FiltroMultiplo rotulo="Cliente" opcoes={opcoes.clientes} valor={filtros.cliente} aoMudar={multi("cliente")} />
            <FiltroMultiplo rotulo="Produto" opcoes={opcoes.produtos} valor={filtros.produto} aoMudar={multi("produto")} />
            <FiltroMultiplo rotulo="Categoria" opcoes={opcoes.categorias} valor={filtros.categoria} aoMudar={multi("categoria")} />
            <SelectFiltro
              rotulo="Ordenar por"
              valor={valor("ordem")}
              aoMudar={definir("ordem")}
              opcoes={[{ valor: "recentes", rotulo: "Atualizados recentemente" }]}
              todos="Vencimento mais próximo"
            />
          </div>
        </fieldset>

        <fieldset className="grid gap-2">
          <legend className="mb-1 text-sm font-semibold">Colunas exibidas</legend>
          <p className="text-xs text-muted-foreground">Protocolo e assunto aparecem sempre.</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {COLUNAS_CHAMADO.map((col) => (
              <Label key={col} className="flex items-center gap-2 rounded-md border p-2 font-normal">
                <Checkbox
                  checked={colunas.includes(col)}
                  onCheckedChange={(marcado) =>
                    setColunas((l) => (marcado ? [...l, col] : l.filter((c) => c !== col)))
                  }
                />
                {ROTULO_COLUNA[col]}
              </Label>
            ))}
          </div>
        </fieldset>

        <DialogFooter>
          <BotaoSalvar pendente={pendente}>{card ? "Salvar card" : "Adicionar ao painel"}</BotaoSalvar>
        </DialogFooter>
      </form>
    </Modal>
  )
}

export function AcoesCard({ card, primeiro, ultimo }: { card: CardPainel; primeiro: boolean; ultimo: boolean }) {
  const { pendente, executar } = useAcao()
  return (
    <div className="flex items-center gap-0.5">
      <Button
        variant="ghost"
        size="icon"
        className="size-7"
        disabled={pendente || primeiro}
        onClick={() => executar(() => moverCardPainel(card.id, -1))}
        aria-label="Mover card para cima"
      >
        <ArrowUp />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        className="size-7"
        disabled={pendente || ultimo}
        onClick={() => executar(() => moverCardPainel(card.id, 1))}
        aria-label="Mover card para baixo"
      >
        <ArrowDown />
      </Button>
      <Confirmar
        titulo={`Remover o card "${card.nome}"?`}
        descricao="Só o card sai do painel; os chamados não mudam."
        rotuloAcao="Remover"
        aoConfirmar={() => executar(() => excluirCardPainel(card.id))}
        gatilho={
          <Button variant="ghost" size="icon" className="size-7" disabled={pendente} aria-label={`Remover o card ${card.nome}`}>
            <Trash2 />
          </Button>
        }
      />
    </div>
  )
}


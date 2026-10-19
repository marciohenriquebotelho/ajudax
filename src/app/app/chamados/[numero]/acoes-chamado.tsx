"use client"

import { useState } from "react"
import { ArrowRight, ArrowRightLeft, Ban, EyeOff, Hand, ListChecks, Lock, Tags, UserPlus, UserRoundCog, X, XCircle } from "lucide-react"

import { BotaoSalvar, CampoAreaTexto, CampoSelect, Confirmar, Modal, useAcao, type Opcao } from "@/components/formulario"
import { PontoCor } from "@/components/formulario"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { DialogFooter } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { cn } from "@/lib/utils"
import {
  adicionarResponsavel,
  alterarPrioridade,
  converterEmNotaInterna,
  alterarStatus,
  assumir,
  bloquearReabertura,
  cancelarInterno,
  reatribuir,
  reclassificar,
  removerResponsavel,
  transferir,
} from "../acoes"

export type OpcaoStatus = Opcao & { comportamento: string }

/** Valor atual mostrado, fixo, ao lado da escolha do novo ("Suporte › Receptivo → [novo setor]"). */
type ValorAtual = { rotulo: string; cor?: string }

/**
 * Modal genérico: escolha (opcional) + motivo, enviando para uma ação.
 * Com `atual`, a escolha aparece como "atual → novo".
 */
function ModalAcao({
  titulo,
  descricao,
  gatilho,
  rotuloEscolha,
  opcoes,
  atual,
  valorInicial = "",
  motivoObrigatorio,
  rotuloMotivo = "Motivo",
  rotuloBotao,
  destrutiva,
  aoEnviar,
}: {
  titulo: string
  descricao?: React.ReactNode
  gatilho: React.ReactNode
  rotuloEscolha?: string
  opcoes?: Opcao[]
  atual?: ValorAtual
  valorInicial?: string
  motivoObrigatorio?: boolean | ((escolha: string) => boolean)
  rotuloMotivo?: string
  rotuloBotao: string
  destrutiva?: boolean
  aoEnviar: (escolha: string, motivo: string) => Promise<{ erro?: string; ok?: string }>
}) {
  const [aberto, setAberto] = useState(false)
  const [escolha, setEscolha] = useState(valorInicial)
  const [motivo, setMotivo] = useState("")
  const [erros, setErros] = useState<{ escolha?: string; motivo?: string }>({})
  const { pendente, executar } = useAcao()
  const exigeMotivo = typeof motivoObrigatorio === "function" ? motivoObrigatorio(escolha) : Boolean(motivoObrigatorio)

  function enviar(e: React.FormEvent) {
    e.preventDefault()
    const novos: typeof erros = {}
    if (opcoes && !escolha) novos.escolha = "Escolha uma opção."
    if (exigeMotivo && !motivo.trim()) novos.motivo = "Informe o motivo."
    setErros(novos)
    if (Object.keys(novos).length) return
    executar(() => aoEnviar(escolha, motivo), () => {
      setAberto(false)
      setMotivo("")
    })
  }

  return (
    <Modal
      aberto={aberto}
      aoMudar={(a) => {
        setAberto(a)
        if (a) {
          setEscolha(valorInicial)
          setErros({})
        }
      }}
      titulo={titulo}
      descricao={descricao}
      gatilho={gatilho}
      className={atual ? "sm:max-w-2xl" : undefined}
    >
      <form onSubmit={enviar} className="grid gap-4" noValidate>
        {opcoes && rotuloEscolha && (
          <div className={cn(atual && "grid items-start gap-2 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:gap-3")}>
            {atual && (
              <>
                <div className="grid gap-2">
                  <Label>Atual</Label>
                  <div
                    className="flex h-9 items-center gap-2 rounded-md border bg-muted/60 px-3 text-sm"
                    title={atual.rotulo}
                    aria-readonly
                  >
                    {atual.cor && <PontoCor cor={atual.cor} />}
                    <span className="truncate">{atual.rotulo}</span>
                  </div>
                </div>
                <ArrowRight aria-hidden className="mx-auto size-4 rotate-90 text-muted-foreground sm:mt-9 sm:rotate-0" />
              </>
            )}
            <CampoSelect
              rotulo={rotuloEscolha}
              valor={escolha}
              aoMudar={setEscolha}
              opcoes={opcoes}
              placeholder={atual ? "Selecione o novo" : undefined}
              erro={erros.escolha}
              ajuda={opcoes.length === 0 ? "Nenhuma opção disponível." : undefined}
            />
          </div>
        )}
        <CampoAreaTexto
          rotulo={exigeMotivo ? rotuloMotivo : `${rotuloMotivo} (opcional)`}
          rows={3}
          value={motivo}
          onChange={(e) => setMotivo(e.target.value)}
          erro={erros.motivo}
        />
        <DialogFooter>
          <BotaoSalvar pendente={pendente} variant={destrutiva ? "destructive" : "default"}>
            {rotuloBotao}
          </BotaoSalvar>
        </DialogFooter>
      </form>
    </Modal>
  )
}

const botaoLateral = "w-full justify-start"

export function MudarStatus({ chamadoId, atual, opcoes }: { chamadoId: number; atual: string; opcoes: OpcaoStatus[] }) {
  const cancelamento = (id: string) => opcoes.find((o) => o.valor === id)?.comportamento === "cancelado"
  const statusAtual = opcoes.find((o) => o.valor === atual)
  return (
    <ModalAcao
      titulo="Alterar status"
      descricao="Mudar para um status de espera pausa o SLA; Concluído encerra o atendimento e envia ao solicitante o pedido de avaliação."
      gatilho={
        <Button variant="outline" className={botaoLateral}>
          <ListChecks />
          Alterar status
        </Button>
      }
      rotuloEscolha="Novo status"
      atual={statusAtual && { rotulo: statusAtual.rotulo, cor: statusAtual.cor }}
      opcoes={opcoes.filter((o) => o.valor !== atual)}
      motivoObrigatorio={cancelamento}
      rotuloMotivo="Motivo / observação"
      rotuloBotao="Alterar status"
      aoEnviar={(s, m) => alterarStatus(chamadoId, Number(s), m)}
    />
  )
}

export function MudarPrioridade({ chamadoId, atual, opcoes }: { chamadoId: number; atual: string; opcoes: Opcao[] }) {
  const { pendente, executar } = useAcao()
  return (
    <Select value={atual} disabled={pendente} onValueChange={(v) => executar(() => alterarPrioridade(chamadoId, Number(v)))}>
      <SelectTrigger aria-label="Prioridade" className="h-8 w-full">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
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

export function Reclassificar({ chamadoId, opcoes, categoriaAtual }: { chamadoId: number; opcoes: Opcao[]; categoriaAtual: string }) {
  return (
    <ModalAcao
      titulo="Reclassificar chamado"
      descricao="Os prazos de SLA são recalculados a partir da data de abertura, não de agora."
      gatilho={
        <Button variant="outline" className={botaoLateral}>
          <Tags />
          Reclassificar
        </Button>
      }
      rotuloEscolha="Nova categoria"
      atual={{ rotulo: categoriaAtual }}
      opcoes={opcoes}
      motivoObrigatorio
      rotuloBotao="Reclassificar"
      aoEnviar={(c, m) => reclassificar(chamadoId, Number(c), m)}
    />
  )
}

export function Reatribuir({ chamadoId, opcoes, responsavelAtual }: { chamadoId: number; opcoes: Opcao[]; responsavelAtual: string }) {
  return (
    <ModalAcao
      titulo="Reatribuir"
      descricao="Passe o chamado para outra pessoa do mesmo setor."
      gatilho={
        <Button variant="outline" className={botaoLateral}>
          <UserRoundCog />
          Reatribuir
        </Button>
      }
      rotuloEscolha="Novo responsável"
      atual={{ rotulo: responsavelAtual }}
      opcoes={opcoes}
      rotuloBotao="Reatribuir"
      aoEnviar={(a, m) => reatribuir(chamadoId, Number(a), m)}
    />
  )
}

export function Transferir({ chamadoId, opcoes, setorAtual }: { chamadoId: number; opcoes: Opcao[]; setorAtual: string }) {
  return (
    <ModalAcao
      titulo="Transferir para outro setor"
      descricao="O chamado fica sem responsável, entra na distribuição automática do novo setor e, se o setor tiver status padrão, passa para ele."
      gatilho={
        <Button variant="outline" className={botaoLateral}>
          <ArrowRightLeft />
          Transferir setor
        </Button>
      }
      rotuloEscolha="Novo setor"
      atual={{ rotulo: setorAtual }}
      opcoes={opcoes}
      rotuloBotao="Transferir"
      aoEnviar={(s, m) => transferir(chamadoId, Number(s), m)}
    />
  )
}

export function BloquearReabertura({ chamadoId }: { chamadoId: number }) {
  return (
    <ModalAcao
      titulo="Bloquear reabertura"
      descricao="O solicitante não poderá reabrir este chamado, mesmo dentro da janela; o portal oferecerá abrir um novo chamado vinculado."
      gatilho={
        <Button variant="outline" className={botaoLateral}>
          <Lock />
          Bloquear reabertura
        </Button>
      }
      motivoObrigatorio
      rotuloBotao="Bloquear"
      aoEnviar={(_, m) => bloquearReabertura(chamadoId, m)}
    />
  )
}

export function CancelarChamado({ chamadoId }: { chamadoId: number }) {
  return (
    <ModalAcao
      titulo="Cancelar chamado"
      descricao="O chamado é encerrado sem solução. Esta ação não pode ser desfeita pela equipe."
      gatilho={
        <Button variant="outline" className={`${botaoLateral} text-destructive hover:text-destructive`}>
          <XCircle />
          Cancelar chamado
        </Button>
      }
      motivoObrigatorio
      rotuloBotao="Cancelar chamado"
      destrutiva
      aoEnviar={(_, m) => cancelarInterno(chamadoId, m)}
    />
  )
}

export function Assumir({ chamadoId, className }: { chamadoId: number; className?: string }) {
  const { pendente, executar } = useAcao()
  return (
    <Button size="sm" className={className} disabled={pendente} onClick={() => executar(() => assumir(chamadoId))}>
      <Hand />
      Assumir
    </Button>
  )
}

export function AvisoBloqueio({ motivo }: { motivo: string }) {
  return (
    <p className="flex items-start gap-2 rounded-lg bg-muted p-2.5 text-xs">
      <Ban className="mt-0.5 size-3.5 shrink-0" />
      <span>
        <strong>Reabertura bloqueada:</strong> {motivo}
      </span>
    </p>
  )
}

export function AdicionarResponsavel({
  chamadoId,
  opcoes,
  semPrincipal,
}: {
  chamadoId: number
  opcoes: Opcao[]
  semPrincipal: boolean
}) {
  const [aberto, setAberto] = useState(false)
  const [escolha, setEscolha] = useState("")
  const [erro, setErro] = useState<string>()
  const { pendente, executar } = useAcao()

  return (
    <Modal
      aberto={aberto}
      aoMudar={(a) => {
        setAberto(a)
        setEscolha("")
        setErro(undefined)
      }}
      titulo="Adicionar responsável"
      descricao={
        semPrincipal
          ? "O chamado está sem responsável: a pessoa escolhida vira a responsável principal."
          : "A pessoa passa a ver e atender o chamado junto com o responsável principal, mesmo sendo de outro setor."
      }
      gatilho={
        <Button variant="ghost" size="sm" className="mt-1 h-7 px-2 text-primary">
          <UserPlus />
          Adicionar responsável
        </Button>
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (!escolha) {
            setErro("Escolha uma pessoa da equipe.")
            return
          }
          executar(() => adicionarResponsavel(chamadoId, Number(escolha)), () => setAberto(false))
        }}
        className="grid gap-4"
        noValidate
      >
        <CampoSelect rotulo="Pessoa da equipe" valor={escolha} aoMudar={setEscolha} opcoes={opcoes} erro={erro} />
        <DialogFooter>
          <BotaoSalvar pendente={pendente}>Adicionar</BotaoSalvar>
        </DialogFooter>
      </form>
    </Modal>
  )
}

export function RemoverResponsavel({ chamadoId, atendenteId, nome }: { chamadoId: number; atendenteId: number; nome: string }) {
  const { pendente, executar } = useAcao()
  return (
    <button
      type="button"
      disabled={pendente}
      onClick={() => executar(() => removerResponsavel(chamadoId, atendenteId))}
      aria-label={`Remover ${nome} dos responsáveis`}
      title="Remover dos responsáveis"
      className="rounded p-0.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive disabled:opacity-50"
    >
      <X className="size-3.5" />
    </button>
  )
}

export function ConverterEmNota({ mensagemId }: { mensagemId: number }) {
  const { pendente, executar } = useAcao()
  return (
    <Confirmar
      titulo="Converter em nota interna?"
      descricao="O solicitante deixa de ver esta mensagem e os anexos dela no portal. Se o e-mail da resposta ainda não saiu, ele é cancelado; se já saiu, não há como desfazer o envio."
      rotuloAcao="Converter"
      aoConfirmar={() => executar(() => converterEmNotaInterna(mensagemId))}
      gatilho={
        <button
          type="button"
          disabled={pendente}
          className="inline-flex items-center gap-1 rounded px-1 text-muted-foreground hover:bg-alerta-suave hover:text-amber-700 disabled:opacity-50 dark:hover:text-amber-300"
          title="Converter em nota interna"
        >
          <EyeOff className="size-3.5" />
          <span className="sr-only sm:not-sr-only">Tornar nota interna</span>
        </button>
      }
    />
  )
}

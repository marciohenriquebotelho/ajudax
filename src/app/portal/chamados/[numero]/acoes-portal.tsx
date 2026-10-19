"use client"

import { useState } from "react"
import { RotateCcw, Star, XCircle } from "lucide-react"

import { BotaoSalvar, CampoAreaTexto, Modal, useAcao } from "@/components/formulario"
import { Button } from "@/components/ui/button"
import { DialogFooter } from "@/components/ui/dialog"
import { cn } from "@/lib/utils"
import { avaliarPortal, cancelarPortal, reabrirPortal } from "../acoes"

const ROTULOS_NOTA = ["", "Muito ruim", "Ruim", "Regular", "Bom", "Excelente"]

export function Avaliar({ chamadoId, abrirAoCarregar }: { chamadoId: number; abrirAoCarregar?: boolean }) {
  const [aberto, setAberto] = useState(Boolean(abrirAoCarregar))
  const [nota, setNota] = useState(0)
  const [comentario, setComentario] = useState("")
  const [erro, setErro] = useState<string>()
  const { pendente, executar } = useAcao()

  function enviar(e: React.FormEvent) {
    e.preventDefault()
    if (!nota) {
      setErro("Escolha uma nota de 1 a 5.")
      return
    }
    executar(() => avaliarPortal(chamadoId, { nota, comentario }), () => setAberto(false))
  }

  return (
    <Modal
      aberto={aberto}
      aoMudar={setAberto}
      titulo="Avaliar atendimento"
      descricao="Sua avaliação encerra o chamado e ajuda a equipe a melhorar."
      gatilho={
        <Button>
          <Star />
          Avaliar
        </Button>
      }
    >
      <form onSubmit={enviar} className="grid gap-4" noValidate>
        <fieldset>
          <legend className="mb-2 text-sm font-medium">Como foi o atendimento?</legend>
          <div className="flex items-center gap-1" role="radiogroup">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={nota === n}
                aria-label={`${n} — ${ROTULOS_NOTA[n]}`}
                onClick={() => {
                  setNota(n)
                  setErro(undefined)
                }}
                className="rounded-md p-1 transition-transform hover:scale-110 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                <Star className={cn("size-8", n <= nota ? "fill-alerta text-alerta" : "text-muted-foreground/40")} />
              </button>
            ))}
            <span className="ml-2 text-sm text-muted-foreground">{ROTULOS_NOTA[nota]}</span>
          </div>
          {erro && <p className="mt-1 text-xs font-medium text-destructive">{erro}</p>}
        </fieldset>
        <CampoAreaTexto
          rotulo="Comentário (opcional)"
          rows={3}
          value={comentario}
          onChange={(e) => setComentario(e.target.value)}
        />
        <DialogFooter>
          <BotaoSalvar pendente={pendente}>Enviar avaliação</BotaoSalvar>
        </DialogFooter>
      </form>
    </Modal>
  )
}

export function Reabrir({ chamadoId, prazo }: { chamadoId: number; prazo?: string }) {
  const [aberto, setAberto] = useState(false)
  const [motivo, setMotivo] = useState("")
  const [erro, setErro] = useState<string>()
  const { pendente, executar } = useAcao()

  function enviar(e: React.FormEvent) {
    e.preventDefault()
    if (!motivo.trim()) {
      setErro("Conte o que ainda não foi resolvido.")
      return
    }
    executar(() => reabrirPortal(chamadoId, motivo), () => {
      setAberto(false)
      setMotivo("")
    })
  }

  return (
    <Modal
      aberto={aberto}
      aoMudar={setAberto}
      titulo="Reabrir chamado"
      descricao={prazo ? `Você pode reabrir até ${prazo}.` : "O chamado volta para a equipe com o mesmo número."}
      gatilho={
        <Button variant="outline">
          <RotateCcw />
          Reabrir
        </Button>
      }
    >
      <form onSubmit={enviar} className="grid gap-4" noValidate>
        <CampoAreaTexto
          rotulo="O que ainda não foi resolvido?"
          rows={4}
          value={motivo}
          erro={erro}
          onChange={(e) => setMotivo(e.target.value)}
        />
        <DialogFooter>
          <BotaoSalvar pendente={pendente}>Reabrir chamado</BotaoSalvar>
        </DialogFooter>
      </form>
    </Modal>
  )
}

export function Cancelar({ chamadoId }: { chamadoId: number }) {
  const [aberto, setAberto] = useState(false)
  const [motivo, setMotivo] = useState("")
  const { pendente, executar } = useAcao()

  return (
    <Modal
      aberto={aberto}
      aoMudar={setAberto}
      titulo="Cancelar chamado"
      descricao="Use quando não precisar mais de ajuda. Esta ação não pode ser desfeita."
      gatilho={
        <Button variant="ghost" className="text-destructive hover:bg-destructive/10 hover:text-destructive">
          <XCircle />
          Cancelar chamado
        </Button>
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault()
          executar(() => cancelarPortal(chamadoId, motivo), () => setAberto(false))
        }}
        className="grid gap-4"
        noValidate
      >
        <CampoAreaTexto
          rotulo="Motivo (opcional)"
          rows={3}
          value={motivo}
          onChange={(e) => setMotivo(e.target.value)}
        />
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => setAberto(false)}>
            Voltar
          </Button>
          <BotaoSalvar pendente={pendente} variant="destructive">
            Cancelar chamado
          </BotaoSalvar>
        </DialogFooter>
      </form>
    </Modal>
  )
}

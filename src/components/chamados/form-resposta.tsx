"use client"

import * as React from "react"
import { Lock, Send } from "lucide-react"

import { SeletorAnexos, useAnexos, type AnexoEnviado } from "@/components/chamados/anexos-upload"
import { BotaoSalvar, useAcao, type Resultado } from "@/components/formulario"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"

/**
 * Caixa de resposta com anexos. `permitirNota` mostra o modo "nota interna"
 * (só equipe). A ação recebida é uma Server Action que chama responder_chamado.
 */
export function FormResposta({
  empresaId,
  responder,
  permitirNota = false,
  placeholder = "Escreva sua mensagem…",
}: {
  empresaId: number
  responder: (dados: { corpo: string; interna: boolean; anexos: AnexoEnviado[] }) => Promise<Resultado>
  permitirNota?: boolean
  placeholder?: string
}) {
  const [corpo, setCorpo] = React.useState("")
  const [interna, setInterna] = React.useState(false)
  const [erro, setErro] = React.useState<string>()
  const anexos = useAnexos(empresaId)
  const { pendente, executar } = useAcao()
  const idNota = React.useId()

  function enviar(e: React.FormEvent) {
    e.preventDefault()
    if (!corpo.trim()) {
      setErro("Escreva a mensagem.")
      return
    }
    setErro(undefined)
    executar(
      () => responder({ corpo: corpo.trim(), interna, anexos: anexos.anexos }),
      () => {
        setCorpo("")
        anexos.limpar()
      }
    )
  }

  return (
    <form
      onSubmit={enviar}
      className={cn(
        "grid gap-3 rounded-xl border bg-card p-4",
        interna && "border-alerta/50 bg-alerta-suave/40"
      )}
      noValidate
    >
      {permitirNota && (
        <div className="flex items-center gap-2">
          <Switch id={idNota} checked={interna} onCheckedChange={setInterna} />
          <Label htmlFor={idNota} className="flex items-center gap-1.5">
            <Lock className="size-3.5" />
            Nota interna (o solicitante não vê)
          </Label>
        </div>
      )}
      <Textarea
        value={corpo}
        onChange={(e) => setCorpo(e.target.value)}
        placeholder={interna ? "Anotação visível só para a equipe…" : placeholder}
        rows={8}
        className="min-h-44 resize-y"
        aria-label="Mensagem"
        aria-invalid={Boolean(erro)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) enviar(e)
        }}
      />
      {erro && <p className="text-xs font-medium text-destructive">{erro}</p>}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <SeletorAnexos controle={anexos} />
        <BotaoSalvar pendente={pendente} disabled={pendente || anexos.enviando}>
          {!pendente && <Send />}
          {interna ? "Salvar nota" : "Enviar"}
        </BotaoSalvar>
      </div>
    </form>
  )
}

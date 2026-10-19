"use client"

import * as React from "react"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"

export type Resultado = { erro?: string; ok?: string; aviso?: string }

/** Mostra o resultado da ação; devolve true quando deu certo. */
export function avisar(r: Resultado) {
  if (r.erro) {
    toast.error(r.erro)
    return false
  }
  if (r.aviso) toast.warning(r.aviso)
  if (r.ok) toast.success(r.ok)
  return true
}

/** Executa uma Server Action em transição, com toast do resultado. */
export function useAcao() {
  const [pendente, iniciar] = React.useTransition()
  const executar = React.useCallback(
    (acao: () => Promise<Resultado>, aoConcluir?: () => void) =>
      iniciar(async () => {
        if (avisar(await acao())) aoConcluir?.()
      }),
    []
  )
  return { pendente, executar }
}

export function BotaoSalvar({
  pendente,
  children = "Salvar",
  ...props
}: React.ComponentProps<typeof Button> & { pendente: boolean }) {
  return (
    <Button type="submit" disabled={pendente} {...props}>
      {pendente && <Loader2 className="animate-spin" />}
      {children}
    </Button>
  )
}

/** Modal com gatilho e estado de abertura controlado por quem usa. */
export function Modal({
  gatilho,
  titulo,
  descricao,
  aberto,
  aoMudar,
  children,
  className,
}: {
  gatilho?: React.ReactNode
  titulo: string
  descricao?: React.ReactNode
  aberto: boolean
  aoMudar: (aberto: boolean) => void
  children: React.ReactNode
  className?: string
}) {
  return (
    <Dialog open={aberto} onOpenChange={aoMudar}>
      {gatilho && <DialogTrigger asChild>{gatilho}</DialogTrigger>}
      <DialogContent className={cn("max-h-[90dvh] overflow-y-auto", className)}>
        <DialogHeader>
          <DialogTitle>{titulo}</DialogTitle>
          {descricao ? (
            <DialogDescription>{descricao}</DialogDescription>
          ) : (
            <DialogDescription className="sr-only">{titulo}</DialogDescription>
          )}
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  )
}

/** Confirmação para ações destrutivas (excluir, remover). */
export function Confirmar({
  gatilho,
  titulo,
  descricao,
  rotuloAcao = "Excluir",
  aoConfirmar,
}: {
  gatilho: React.ReactNode
  titulo: string
  descricao?: string
  rotuloAcao?: string
  aoConfirmar: () => void
}) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>{gatilho}</AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{titulo}</AlertDialogTitle>
          {descricao && <AlertDialogDescription>{descricao}</AlertDialogDescription>}
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Voltar</AlertDialogCancel>
          <AlertDialogAction
            className="bg-destructive text-white hover:bg-destructive/90"
            onClick={aoConfirmar}
          >
            {rotuloAcao}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

function Rotulado({
  id,
  rotulo,
  erro,
  ajuda,
  children,
}: {
  id: string
  rotulo: string
  erro?: string
  ajuda?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{rotulo}</Label>
      {children}
      {ajuda && !erro && <p className="text-xs text-muted-foreground">{ajuda}</p>}
      {erro && <p className="text-xs font-medium text-destructive">{erro}</p>}
    </div>
  )
}

export type Opcao = { valor: string; rotulo: string; descricao?: string; cor?: string }

/** Select controlado (use com Controller do react-hook-form). */
export function CampoSelect({
  rotulo,
  valor,
  aoMudar,
  opcoes,
  placeholder = "Selecione",
  erro,
  ajuda,
  desabilitado,
  className,
}: {
  rotulo: string
  valor: string | undefined
  aoMudar: (valor: string) => void
  opcoes: Opcao[]
  placeholder?: string
  erro?: string
  ajuda?: React.ReactNode
  desabilitado?: boolean
  className?: string
}) {
  const id = React.useId()
  return (
    <Rotulado id={id} rotulo={rotulo} erro={erro} ajuda={ajuda}>
      <Select value={valor || undefined} onValueChange={aoMudar} disabled={desabilitado}>
        <SelectTrigger id={id} aria-invalid={Boolean(erro)} className={cn("w-full", className)}>
          <SelectValue placeholder={placeholder} />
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
    </Rotulado>
  )
}

export const CampoAreaTexto = React.forwardRef<
  HTMLTextAreaElement,
  React.ComponentProps<typeof Textarea> & { rotulo: string; erro?: string; ajuda?: React.ReactNode }
>(function CampoAreaTexto({ rotulo, erro, ajuda, id, ...props }, ref) {
  const gerado = React.useId()
  const campoId = id ?? gerado
  return (
    <Rotulado id={campoId} rotulo={rotulo} erro={erro} ajuda={ajuda}>
      <Textarea ref={ref} id={campoId} aria-invalid={Boolean(erro)} {...props} />
    </Rotulado>
  )
})

/** Liga/desliga com título e explicação. */
export function CampoSwitch({
  rotulo,
  descricao,
  valor,
  aoMudar,
  desabilitado,
}: {
  rotulo: string
  descricao?: string
  valor: boolean
  aoMudar: (v: boolean) => void
  desabilitado?: boolean
}) {
  const id = React.useId()
  return (
    <div className="flex items-start justify-between gap-4 rounded-lg border p-3">
      <div className="grid gap-1">
        <Label htmlFor={id}>{rotulo}</Label>
        {descricao && <p className="text-xs text-muted-foreground">{descricao}</p>}
      </div>
      <Switch id={id} checked={valor} onCheckedChange={aoMudar} disabled={desabilitado} />
    </div>
  )
}

/** Cor em hexadecimal (#RRGGBB), com seletor nativo. */
export function CampoCor({
  rotulo = "Cor",
  valor,
  aoMudar,
  erro,
}: {
  rotulo?: string
  valor: string
  aoMudar: (v: string) => void
  erro?: string
}) {
  const id = React.useId()
  return (
    <Rotulado id={id} rotulo={rotulo} erro={erro}>
      <div className="flex items-center gap-2">
        <input
          type="color"
          aria-label={`${rotulo}: seletor`}
          value={/^#[0-9a-fA-F]{6}$/.test(valor) ? valor : "#64748b"}
          onChange={(e) => aoMudar(e.target.value)}
          className="h-9 w-12 cursor-pointer rounded-md border bg-transparent p-1"
        />
        <Input
          id={id}
          value={valor}
          maxLength={7}
          onChange={(e) => aoMudar(e.target.value)}
          className="font-mono uppercase"
          aria-invalid={Boolean(erro)}
        />
      </div>
    </Rotulado>
  )
}

/** Bolinha com a cor vinda do banco (status, prioridade). */
export function PontoCor({ cor, className }: { cor: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn("inline-block size-2.5 shrink-0 rounded-full", className)}
      style={{ backgroundColor: cor }}
    />
  )
}

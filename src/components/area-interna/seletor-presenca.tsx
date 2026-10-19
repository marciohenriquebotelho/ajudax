"use client"

import { useOptimistic, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"

import { alterarDisponibilidade } from "@/app/app/acoes"
import { cn } from "@/lib/utils"

/**
 * Disponível/Indisponível. Indisponíveis não recebem chamados da distribuição automática;
 * ao voltar, o banco distribui a fila dos setores do atendente.
 */
export function SeletorPresenca({ inicial, className }: { inicial: boolean; className?: string }) {
  const router = useRouter()
  const [pendente, iniciar] = useTransition()
  const [disponivel, setDisponivel] = useOptimistic(inicial)

  const alternar = (valor: boolean) => {
    if (valor === disponivel) return
    iniciar(async () => {
      setDisponivel(valor)
      const r = await alterarDisponibilidade(valor)
      if (r.erro) {
        toast.error(r.erro)
        return
      }
      toast.success(valor ? "Você está disponível e volta a receber chamados." : "Você está indisponível e não recebe novos chamados.")
      router.refresh()
    })
  }

  return (
    <div
      role="radiogroup"
      aria-label="Disponibilidade"
      aria-busy={pendente}
      className={cn("grid grid-cols-2 gap-1 rounded-lg bg-muted p-1 text-xs font-semibold", className)}
    >
      {[
        { valor: true, rotulo: "Disponível", cor: "bg-sucesso" },
        { valor: false, rotulo: "Indisponível", cor: "bg-muted-foreground" },
      ].map(({ valor, rotulo, cor }) => {
        const marcado = disponivel === valor
        return (
          <button
            key={rotulo}
            type="button"
            role="radio"
            aria-checked={marcado}
            disabled={pendente}
            onClick={() => alternar(valor)}
            className={cn(
              "flex cursor-pointer items-center justify-center gap-1.5 rounded-md px-2 py-1.5 transition-colors disabled:cursor-wait",
              marcado ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
            )}
          >
            <span className={cn("size-2 rounded-full", marcado ? cor : "bg-border")} />
            {rotulo}
          </button>
        )
      })}
    </div>
  )
}

"use client"

import { Loader2, LogIn } from "lucide-react"

import { useAcao } from "@/components/formulario"
import { Button } from "@/components/ui/button"
import { acessarEmpresa } from "./acesso-suporte"

/** Entra na área interna da empresa como um administrador dela. */
export function BotaoAcessarEmpresa({
  empresa,
  variant = "ghost",
}: {
  empresa: { id: number; nome: string }
  variant?: "ghost" | "outline"
}) {
  const { pendente, executar } = useAcao()
  return (
    <Button
      variant={variant}
      size="sm"
      disabled={pendente}
      aria-label={`Acessar ${empresa.nome}`}
      title="Entrar na área da empresa como um administrador dela"
      // Deu certo: a action redireciona para /app e não devolve resultado
      onClick={() => executar(async () => (await acessarEmpresa(empresa.id)) ?? {})}
    >
      {pendente ? <Loader2 className="animate-spin" /> : <LogIn />}
      Acessar
    </Button>
  )
}

"use client"

import { useSearchParams } from "next/navigation"
import { AlertTriangle } from "lucide-react"

/** Aviso quando o usuário chega por um link de convite/recuperação inválido ou expirado. */
export function AvisoLink() {
  const params = useSearchParams()
  if (params.get("erro") !== "link") return null
  return (
    <div className="mb-5 flex gap-2 rounded-lg border border-alerta/40 bg-alerta-suave p-3 text-sm">
      <AlertTriangle className="mt-0.5 size-4 shrink-0 text-alerta" />
      <p>O link expirou ou já foi usado. Peça um novo convite ou use “Esqueci minha senha”.</p>
    </div>
  )
}

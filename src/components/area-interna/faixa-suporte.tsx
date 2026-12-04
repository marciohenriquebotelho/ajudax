import { ArrowLeft, ShieldCheck } from "lucide-react"

import { voltarParaPlataforma } from "@/app/plataforma/acesso-suporte"
import { Button } from "@/components/ui/button"
import type { AcessoSuporte } from "@/lib/acesso-suporte"

/** Aviso fixo enquanto o super admin acessa a empresa como um administrador dela. */
export function FaixaSuporte({ acesso, nomeUsuario }: { acesso: AcessoSuporte; nomeUsuario: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-terciaria/30 bg-terciaria-suave px-4 py-2 text-sm">
      <p className="flex min-w-0 items-center gap-2">
        <ShieldCheck className="size-4 shrink-0 text-terciaria" />
        <span className="min-w-0">
          Acesso de suporte a <strong>{acesso.empresaNome}</strong> como <strong>{nomeUsuario}</strong>. Tudo o que
          você fizer fica no nome desse usuário.
        </span>
      </p>
      <form action={voltarParaPlataforma}>
        <Button type="submit" size="sm" variant="outline">
          <ArrowLeft />
          Voltar à plataforma
        </Button>
      </form>
    </div>
  )
}

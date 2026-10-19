import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"
import { LinkIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { sessaoVeioDeLink } from "@/lib/sessao"
import { FormDefinirSenha } from "./form-definir-senha"

export const metadata: Metadata = { title: "Definir senha" }

/** Destino do link de convite e de recuperação (a sessão vem de /auth/confirm). */
export default function PaginaDefinirSenha() {
  return (
    <div>
      <h1 className="text-2xl font-extrabold tracking-tight">Definir senha</h1>
      <Suspense fallback={<Skeleton className="mt-6 h-48 w-full" />}>
        <Conteudo />
      </Suspense>
    </div>
  )
}

async function Conteudo() {
  if (!(await sessaoVeioDeLink())) {
    return (
      <div className="mt-4 space-y-4">
        <div className="flex gap-3 rounded-lg border border-alerta/30 bg-alerta-suave p-4 text-sm">
          <LinkIcon className="mt-0.5 size-5 shrink-0 text-alerta" />
          <p>
            Esta tela só funciona pelo link enviado por e-mail (convite ou recuperação de senha). O
            link pode ter expirado ou já ter sido usado.
          </p>
        </div>
        <Button asChild className="w-full">
          <Link href="/recuperar-senha">Receber um novo link</Link>
        </Button>
        <Button asChild variant="ghost" className="w-full">
          <Link href="/login">Voltar ao login</Link>
        </Button>
      </div>
    )
  }

  return (
    <>
      <p className="mt-1 mb-6 text-sm text-muted-foreground">
        Escolha a senha que você vai usar para entrar no Ajudax.
      </p>
      <FormDefinirSenha />
    </>
  )
}

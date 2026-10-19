import type { Metadata } from "next"
import { Suspense } from "react"

import { AvisoLink } from "./aviso-link"
import { FormLogin } from "./form-login"

export const metadata: Metadata = { title: "Entrar" }

export default function PaginaLogin() {
  return (
    <div>
      <h1 className="text-2xl font-extrabold tracking-tight">Entrar</h1>
      <p className="mt-1 mb-6 text-sm text-muted-foreground">
        Use o e-mail e a senha do seu convite.
      </p>
      <Suspense>
        <AvisoLink />
      </Suspense>
      <Suspense>
        <FormLogin />
      </Suspense>
      <p className="mt-6 text-center text-xs text-muted-foreground">
        Não tem acesso? Peça um convite ao administrador da sua empresa.
      </p>
    </div>
  )
}

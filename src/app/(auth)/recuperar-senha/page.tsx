import type { Metadata } from "next"
import Link from "next/link"
import { ArrowLeft } from "lucide-react"

import { FormRecuperar } from "./form-recuperar"

export const metadata: Metadata = { title: "Recuperar senha" }

export default function PaginaRecuperarSenha() {
  return (
    <div>
      <h1 className="text-2xl font-extrabold tracking-tight">Recuperar senha</h1>
      <p className="mt-1 mb-6 text-sm text-muted-foreground">
        Enviaremos um link para você definir uma nova senha.
      </p>
      <FormRecuperar />
      <Link
        href="/login"
        className="mt-6 inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline"
      >
        <ArrowLeft className="size-4" /> Voltar para o login
      </Link>
    </div>
  )
}

"use client"

import { useTransition } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { zodResolver } from "@hookform/resolvers/zod"
import { Loader2, LogIn } from "lucide-react"
import { useForm } from "react-hook-form"
import { toast } from "sonner"
import { z } from "zod"

import { Button } from "@/components/ui/button"
import { entrar } from "../acoes"
import { Campo } from "@/components/campo"

const esquema = z.object({
  email: z.email("Informe um e-mail válido."),
  senha: z.string().min(1, "Informe a senha."),
})
type Dados = z.infer<typeof esquema>

export function FormLogin() {
  const [pendente, iniciar] = useTransition()
  const form = useForm<Dados>({
    resolver: zodResolver(esquema),
    defaultValues: { email: "", senha: "" },
  })

  const proximo = useSearchParams().get("proximo")

  const enviar = form.handleSubmit((dados) =>
    iniciar(async () => {
      const r = await entrar(dados, proximo)
      if (r?.erro) toast.error(r.erro)
    })
  )

  return (
    <form onSubmit={enviar} className="grid gap-4" noValidate>
      <Campo
        rotulo="E-mail"
        type="email"
        autoComplete="email"
        placeholder="voce@empresa.com.br"
        erro={form.formState.errors.email?.message}
        {...form.register("email")}
      />
      <Campo
        rotulo="Senha"
        type="password"
        autoComplete="current-password"
        erro={form.formState.errors.senha?.message}
        extra={
          <Link href="/recuperar-senha" className="text-xs font-semibold text-primary hover:underline">
            Esqueci minha senha
          </Link>
        }
        {...form.register("senha")}
      />
      <Button type="submit" size="lg" disabled={pendente} className="mt-2">
        {pendente ? <Loader2 className="animate-spin" /> : <LogIn />}
        Entrar
      </Button>
    </form>
  )
}

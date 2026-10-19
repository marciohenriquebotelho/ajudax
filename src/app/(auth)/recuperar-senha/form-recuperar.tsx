"use client"

import { useState, useTransition } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { Loader2, MailCheck, Send } from "lucide-react"
import { useForm } from "react-hook-form"
import { toast } from "sonner"
import { z } from "zod"

import { Button } from "@/components/ui/button"
import { enviarRecuperacao } from "../acoes"
import { Campo } from "@/components/campo"

const esquema = z.object({ email: z.email("Informe um e-mail válido.") })
type Dados = z.infer<typeof esquema>

export function FormRecuperar() {
  const [pendente, iniciar] = useTransition()
  const [enviado, setEnviado] = useState<string | null>(null)
  const form = useForm<Dados>({ resolver: zodResolver(esquema), defaultValues: { email: "" } })

  const enviar = form.handleSubmit((dados) =>
    iniciar(async () => {
      const r = await enviarRecuperacao(dados)
      if (r?.erro) toast.error(r.erro)
      if (r?.ok) setEnviado(r.ok)
    })
  )

  if (enviado) {
    return (
      <div className="flex gap-3 rounded-lg border border-sucesso/30 bg-sucesso-suave p-4 text-sm">
        <MailCheck className="mt-0.5 size-5 shrink-0 text-sucesso" />
        <p>{enviado}</p>
      </div>
    )
  }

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
      <Button type="submit" size="lg" disabled={pendente}>
        {pendente ? <Loader2 className="animate-spin" /> : <Send />}
        Enviar link
      </Button>
    </form>
  )
}

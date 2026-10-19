"use client"

import { useTransition } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { KeyRound, Loader2 } from "lucide-react"
import { useForm } from "react-hook-form"
import { toast } from "sonner"
import { z } from "zod"

import { Button } from "@/components/ui/button"
import { definirSenha, trocarSenhaInicial } from "../acoes"
import { Campo } from "@/components/campo"

const esquema = z
  .object({
    senha: z.string().min(8, "Use pelo menos 8 caracteres."),
    confirmacao: z.string(),
  })
  .refine((d) => d.senha === d.confirmacao, {
    message: "As senhas não conferem.",
    path: ["confirmacao"],
  })
type Dados = z.infer<typeof esquema>

/** `definir`: link de convite/recuperação. `trocar`: primeiro acesso com a senha padrão. */
export function FormDefinirSenha({ modo = "definir" }: { modo?: "definir" | "trocar" }) {
  const [pendente, iniciar] = useTransition()
  const form = useForm<Dados>({
    resolver: zodResolver(esquema),
    defaultValues: { senha: "", confirmacao: "" },
  })

  const enviar = form.handleSubmit((dados) =>
    iniciar(async () => {
      const r = modo === "trocar" ? await trocarSenhaInicial(dados) : await definirSenha(dados)
      if (r?.erro) toast.error(r.erro)
    })
  )

  return (
    <form onSubmit={enviar} className="grid gap-4" noValidate>
      <Campo
        rotulo="Nova senha"
        type="password"
        autoComplete="new-password"
        erro={form.formState.errors.senha?.message}
        {...form.register("senha")}
      />
      <Campo
        rotulo="Confirme a senha"
        type="password"
        autoComplete="new-password"
        erro={form.formState.errors.confirmacao?.message}
        {...form.register("confirmacao")}
      />
      <Button type="submit" size="lg" disabled={pendente}>
        {pendente ? <Loader2 className="animate-spin" /> : <KeyRound />}
        Salvar senha
      </Button>
    </form>
  )
}

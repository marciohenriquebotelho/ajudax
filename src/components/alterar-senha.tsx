"use client"

import { useTransition } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { Loader2 } from "lucide-react"
import { useForm } from "react-hook-form"
import { toast } from "sonner"
import { z } from "zod"

import { alterarSenha } from "@/app/(auth)/acoes"
import { Campo } from "@/components/campo"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

const esquema = z
  .object({
    atual: z.string().min(1, "Informe a senha atual."),
    senha: z.string().min(8, "Use pelo menos 8 caracteres."),
    confirmacao: z.string(),
  })
  .refine((d) => d.senha === d.confirmacao, {
    message: "As senhas não conferem.",
    path: ["confirmacao"],
  })
  .refine((d) => d.senha !== d.atual, {
    message: "A nova senha precisa ser diferente da atual.",
    path: ["senha"],
  })
type Dados = z.infer<typeof esquema>

/** Modal controlado: abra a partir de um item de menu ou botão. */
export function DialogoAlterarSenha({
  aberto,
  onOpenChange,
}: {
  aberto: boolean
  onOpenChange: (aberto: boolean) => void
}) {
  const [pendente, iniciar] = useTransition()
  const form = useForm<Dados>({
    resolver: zodResolver(esquema),
    defaultValues: { atual: "", senha: "", confirmacao: "" },
  })
  const erros = form.formState.errors

  const fechar = (valor: boolean) => {
    if (!valor) form.reset()
    onOpenChange(valor)
  }

  const enviar = form.handleSubmit((dados) =>
    iniciar(async () => {
      const r = await alterarSenha(dados)
      if (r?.erro) {
        toast.error(r.erro)
        return
      }
      toast.success(r?.ok ?? "Senha alterada.")
      fechar(false)
    })
  )

  return (
    <Dialog open={aberto} onOpenChange={fechar}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Alterar senha</DialogTitle>
          <DialogDescription>Use pelo menos 8 caracteres.</DialogDescription>
        </DialogHeader>
        <form onSubmit={enviar} className="grid gap-4" noValidate>
          <Campo
            rotulo="Senha atual"
            type="password"
            autoComplete="current-password"
            erro={erros.atual?.message}
            {...form.register("atual")}
          />
          <Campo
            rotulo="Nova senha"
            type="password"
            autoComplete="new-password"
            erro={erros.senha?.message}
            {...form.register("senha")}
          />
          <Campo
            rotulo="Confirme a nova senha"
            type="password"
            autoComplete="new-password"
            erro={erros.confirmacao?.message}
            {...form.register("confirmacao")}
          />
          <DialogFooter>
            <Button type="submit" disabled={pendente}>
              {pendente && <Loader2 className="animate-spin" />}
              Salvar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

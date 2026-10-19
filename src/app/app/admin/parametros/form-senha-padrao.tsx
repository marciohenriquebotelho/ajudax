"use client"

import { useState } from "react"
import { Eye, EyeOff } from "lucide-react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { z } from "zod"

import { Campo } from "@/components/campo"
import { BotaoSalvar, useAcao } from "@/components/formulario"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { salvarSenhaPadrao } from "./acoes"

const esquema = z.object({
  senha: z
    .string()
    .refine((v) => v === "" || (v.length >= 8 && v.length <= 72), "Use de 8 a 72 caracteres, ou deixe em branco."),
})
type Dados = z.infer<typeof esquema>

export function FormSenhaPadrao({ senhaAtual }: { senhaAtual: string | null }) {
  const { pendente, executar } = useAcao()
  const [visivel, setVisivel] = useState(false)
  const form = useForm<Dados>({ resolver: zodResolver(esquema), values: { senha: senhaAtual ?? "" } })

  const enviar = form.handleSubmit((dados) => executar(() => salvarSenhaPadrao(dados)))

  return (
    <form onSubmit={enviar} noValidate>
      <Card>
        <CardHeader>
          <CardTitle>Acesso dos solicitantes</CardTitle>
          <CardDescription>
            Com uma senha padrão, os solicitantes novos são criados já com ela, sem convite por e-mail, e
            precisam trocá-la no primeiro acesso. Em branco, eles recebem convite por e-mail.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex max-w-sm items-end gap-2">
            <div className="flex-1">
              <Campo
                rotulo="Senha padrão"
                type={visivel ? "text" : "password"}
                autoComplete="off"
                placeholder="Sem senha padrão"
                erro={form.formState.errors.senha?.message}
                {...form.register("senha")}
              />
            </div>
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label={visivel ? "Ocultar senha" : "Mostrar senha"}
              onClick={() => setVisivel((v) => !v)}
            >
              {visivel ? <EyeOff /> : <Eye />}
            </Button>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            Vale só para quem for cadastrado daqui em diante. Quem ainda não entrou pode ser acessado por
            qualquer pessoa que saiba o e-mail e esta senha, então repasse-a só aos clientes.
          </p>
        </CardContent>
        <CardFooter className="justify-end">
          <BotaoSalvar pendente={pendente}>Salvar senha padrão</BotaoSalvar>
        </CardFooter>
      </Card>
    </form>
  )
}

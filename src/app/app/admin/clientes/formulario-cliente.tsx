"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { zodResolver } from "@hookform/resolvers/zod"
import { Plus } from "lucide-react"
import { Controller, useForm, type UseFormReturn } from "react-hook-form"
import { z } from "zod"

import { Campo } from "@/components/campo"
import { avisar, BotaoSalvar, CampoSwitch, Modal, useAcao } from "@/components/formulario"
import { Button } from "@/components/ui/button"
import { DialogFooter } from "@/components/ui/dialog"
import { documentoValido, formatarDocumento } from "@/lib/documento"
import { salvarCliente } from "./acoes"

const esquema = z.object({
  nome: z.string().trim().min(1, "Informe o nome."),
  documento: z.string().refine(documentoValido, "CPF ou CNPJ inválido."),
  email: z.string().trim().refine((v) => !v || z.email().safeParse(v).success, "Informe um e-mail válido."),
  telefone: z.string(),
  ativo: z.boolean(),
})
type Dados = z.infer<typeof esquema>

export type Cliente = {
  id: number
  nome: string
  documento: string | null
  email: string | null
  telefone: string | null
  ativo: boolean
}

function valores(c?: Cliente): Dados {
  return {
    nome: c?.nome ?? "",
    documento: formatarDocumento(c?.documento),
    email: c?.email ?? "",
    telefone: c?.telefone ?? "",
    ativo: c?.ativo ?? true,
  }
}

function CamposCliente({ form }: { form: UseFormReturn<Dados> }) {
  const erros = form.formState.errors
  return (
    <>
      <Campo rotulo="Nome" placeholder="Clínica Vida Ltda." erro={erros.nome?.message} {...form.register("nome")} />
      <Campo
        rotulo="CPF ou CNPJ (opcional)"
        inputMode="numeric"
        erro={erros.documento?.message}
        {...form.register("documento", {
          onBlur: (e) => form.setValue("documento", formatarDocumento(e.target.value)),
        })}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo rotulo="E-mail de contato" type="email" erro={erros.email?.message} {...form.register("email")} />
        <Campo rotulo="Telefone" type="tel" {...form.register("telefone")} />
      </div>
      <Controller
        control={form.control}
        name="ativo"
        render={({ field }) => (
          <CampoSwitch
            rotulo="Cliente ativo"
            descricao="Inativo, os solicitantes do cliente não conseguem entrar no portal."
            valor={field.value}
            aoMudar={field.onChange}
          />
        )}
      />
    </>
  )
}

export function NovoCliente() {
  const router = useRouter()
  const [aberto, setAberto] = useState(false)
  const [pendente, iniciar] = useTransition()
  const form = useForm<Dados>({ resolver: zodResolver(esquema), defaultValues: valores() })

  const enviar = form.handleSubmit((dados) =>
    iniciar(async () => {
      const r = await salvarCliente(dados)
      if (avisar(r) && r.dados) {
        setAberto(false)
        form.reset()
        router.push(`/app/admin/clientes/${r.dados}`)
      }
    })
  )

  return (
    <Modal
      aberto={aberto}
      aoMudar={setAberto}
      titulo="Novo cliente"
      descricao="Depois de criar, cadastre os solicitantes e os produtos contratados."
      gatilho={
        <Button>
          <Plus />
          Novo cliente
        </Button>
      }
    >
      <form onSubmit={enviar} className="grid gap-4" noValidate>
        <CamposCliente form={form} />
        <DialogFooter>
          <BotaoSalvar pendente={pendente}>Criar cliente</BotaoSalvar>
        </DialogFooter>
      </form>
    </Modal>
  )
}

export function DadosCliente({ cliente }: { cliente: Cliente }) {
  const { pendente, executar } = useAcao()
  const form = useForm<Dados>({ resolver: zodResolver(esquema), values: valores(cliente) })
  const enviar = form.handleSubmit((dados) => executar(() => salvarCliente({ id: cliente.id, ...dados })))

  return (
    <form onSubmit={enviar} className="grid max-w-2xl gap-4" noValidate>
      <CamposCliente form={form} />
      <div className="flex justify-end">
        <BotaoSalvar pendente={pendente} />
      </div>
    </form>
  )
}

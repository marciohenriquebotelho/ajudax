"use client"

import { useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { Pencil, Plus } from "lucide-react"
import { Controller, useForm } from "react-hook-form"
import { z } from "zod"

import { Campo } from "@/components/campo"
import {
  BotaoSalvar,
  CampoCor,
  CampoSelect,
  CampoSwitch,
  Modal,
  useAcao,
  type Opcao,
} from "@/components/formulario"
import { Button } from "@/components/ui/button"
import { DialogFooter } from "@/components/ui/dialog"
import { COMPORTAMENTOS } from "@/lib/dominios"
import { salvarStatus } from "./acoes"

const esquema = z.object({
  nome: z.string().trim().min(1, "Informe o nome."),
  comportamento: z.enum(COMPORTAMENTOS, { error: "Escolha o comportamento." }),
  cor: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use uma cor no formato #RRGGBB."),
  ordem: z.number({ error: "Informe a ordem." }).int("Use um número inteiro."),
  padrao: z.boolean(),
  ativo: z.boolean(),
})
type Dados = z.infer<typeof esquema>

export type Status = {
  id: number
  nome: string
  comportamento: string
  cor: string
  ordem: number
  padrao: boolean
  ativo: boolean
  usado: boolean
}

export function FormStatus({
  status,
  comportamentos,
  proximaOrdem = 0,
}: {
  status?: Status
  comportamentos: Opcao[]
  proximaOrdem?: number
}) {
  const [aberto, setAberto] = useState(false)
  const { pendente, executar } = useAcao()
  const form = useForm<Dados>({
    resolver: zodResolver(esquema),
    values: {
      nome: status?.nome ?? "",
      comportamento: (status?.comportamento as Dados["comportamento"]) ?? ("" as Dados["comportamento"]),
      cor: status?.cor ?? "#64748b",
      ordem: status?.ordem ?? proximaOrdem,
      padrao: status?.padrao ?? false,
      ativo: status?.ativo ?? true,
    },
  })
  const erros = form.formState.errors

  const enviar = form.handleSubmit((dados) =>
    executar(() => salvarStatus({ id: status?.id, ...dados }), () => {
      setAberto(false)
      if (!status) form.reset()
    })
  )

  return (
    <Modal
      aberto={aberto}
      aoMudar={setAberto}
      titulo={status ? "Editar status" : "Novo status"}
      descricao="O nome é livre; o comportamento define as regras (SLA, fila, encerramento)."
      gatilho={
        status ? (
          <Button variant="ghost" size="sm" aria-label={`Editar ${status.nome}`}>
            <Pencil />
            Editar
          </Button>
        ) : (
          <Button>
            <Plus />
            Novo status
          </Button>
        )
      }
    >
      <form onSubmit={enviar} className="grid gap-4" noValidate>
        <div className="grid gap-4 sm:grid-cols-[1fr_6rem]">
          <Campo rotulo="Nome" placeholder="Em análise" erro={erros.nome?.message} {...form.register("nome")} />
          <Campo rotulo="Ordem" type="number" erro={erros.ordem?.message} {...form.register("ordem", { valueAsNumber: true })} />
        </div>
        <Controller
          control={form.control}
          name="comportamento"
          render={({ field }) => (
            <CampoSelect
              rotulo="Comportamento"
              valor={field.value}
              aoMudar={field.onChange}
              opcoes={comportamentos}
              erro={erros.comportamento?.message}
              desabilitado={status?.usado}
              ajuda={
                status?.usado
                  ? "Status já usado por chamados: o comportamento não pode mudar."
                  : comportamentos.find((c) => c.valor === field.value)?.descricao
              }
            />
          )}
        />
        <Controller
          control={form.control}
          name="cor"
          render={({ field }) => <CampoCor valor={field.value} aoMudar={field.onChange} erro={erros.cor?.message} />}
        />
        <Controller
          control={form.control}
          name="padrao"
          render={({ field }) => (
            <CampoSwitch
              rotulo="Padrão do comportamento"
              descricao={
                status?.padrao
                  ? "Para trocar, marque outro status do mesmo comportamento como padrão."
                  : "Usado nas mudanças automáticas do sistema. Substitui o padrão atual."
              }
              valor={field.value}
              aoMudar={field.onChange}
              desabilitado={status?.padrao}
            />
          )}
        />
        <Controller
          control={form.control}
          name="ativo"
          render={({ field }) => (
            <CampoSwitch
              rotulo="Status ativo"
              descricao="Status padrão ou em uso por chamados abertos não pode ser desativado."
              valor={field.value}
              aoMudar={field.onChange}
              desabilitado={status?.padrao}
            />
          )}
        />
        <DialogFooter>
          <BotaoSalvar pendente={pendente} />
        </DialogFooter>
      </form>
    </Modal>
  )
}

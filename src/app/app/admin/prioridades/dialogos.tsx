"use client"

import { useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { Pencil, Plus } from "lucide-react"
import { Controller, useForm } from "react-hook-form"
import { z } from "zod"

import { Campo } from "@/components/campo"
import { BotaoSalvar, CampoCor, CampoSwitch, Modal, useAcao } from "@/components/formulario"
import { Button } from "@/components/ui/button"
import { DialogFooter } from "@/components/ui/dialog"
import { salvarPrioridade } from "./acoes"

const esquema = z.object({
  nome: z.string().trim().min(1, "Informe o nome."),
  cor: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use uma cor no formato #RRGGBB."),
  ordem: z.number({ error: "Informe a ordem." }).int("Use um número inteiro."),
  padrao: z.boolean(),
  ativo: z.boolean(),
})
type Dados = z.infer<typeof esquema>

export type Prioridade = Dados & { id: number }

export function FormPrioridade({ prioridade, proximaOrdem = 0 }: { prioridade?: Prioridade; proximaOrdem?: number }) {
  const [aberto, setAberto] = useState(false)
  const { pendente, executar } = useAcao()
  const form = useForm<Dados>({
    resolver: zodResolver(esquema),
    values: {
      nome: prioridade?.nome ?? "",
      cor: prioridade?.cor ?? "#64748b",
      ordem: prioridade?.ordem ?? proximaOrdem,
      padrao: prioridade?.padrao ?? false,
      ativo: prioridade?.ativo ?? true,
    },
  })
  const erros = form.formState.errors

  const enviar = form.handleSubmit((dados) =>
    executar(() => salvarPrioridade({ id: prioridade?.id, ...dados }), () => {
      setAberto(false)
      if (!prioridade) form.reset()
    })
  )

  return (
    <Modal
      aberto={aberto}
      aoMudar={setAberto}
      titulo={prioridade ? "Editar prioridade" : "Nova prioridade"}
      descricao="A prioridade só ordena a fila (menor ordem = mais urgente). Os prazos vêm da categoria."
      gatilho={
        prioridade ? (
          <Button variant="ghost" size="sm" aria-label={`Editar ${prioridade.nome}`}>
            <Pencil />
            Editar
          </Button>
        ) : (
          <Button>
            <Plus />
            Nova prioridade
          </Button>
        )
      }
    >
      <form onSubmit={enviar} className="grid gap-4" noValidate>
        <div className="grid gap-4 sm:grid-cols-[1fr_6rem]">
          <Campo rotulo="Nome" placeholder="Crítica" erro={erros.nome?.message} {...form.register("nome")} />
          <Campo rotulo="Ordem" type="number" erro={erros.ordem?.message} {...form.register("ordem", { valueAsNumber: true })} />
        </div>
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
              rotulo="Prioridade padrão"
              descricao={
                prioridade?.padrao
                  ? "Para trocar, marque outra prioridade como padrão."
                  : "Usada quando quem abre o chamado não escolhe. Substitui a padrão atual."
              }
              valor={field.value}
              aoMudar={field.onChange}
              desabilitado={prioridade?.padrao}
            />
          )}
        />
        <Controller
          control={form.control}
          name="ativo"
          render={({ field }) => (
            <CampoSwitch
              rotulo="Prioridade ativa"
              descricao="Inativa, não pode ser escolhida em chamados novos."
              valor={field.value}
              aoMudar={field.onChange}
              desabilitado={prioridade?.padrao}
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

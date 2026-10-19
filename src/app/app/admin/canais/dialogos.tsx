"use client"

import { useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { Pencil, Plus, Trash2 } from "lucide-react"
import { Controller, useForm } from "react-hook-form"
import { z } from "zod"

import { Campo } from "@/components/campo"
import { BotaoSalvar, CampoSwitch, Confirmar, Modal, useAcao } from "@/components/formulario"
import { Button } from "@/components/ui/button"
import { DialogFooter } from "@/components/ui/dialog"
import { excluirCanal, salvarCanal } from "./acoes"

const esquema = z.object({
  nome: z.string().trim().min(1, "Informe o nome."),
  ordem: z.number({ error: "Informe a ordem." }).int("Use um número inteiro."),
  ativo: z.boolean(),
})
type Dados = z.infer<typeof esquema>

export type Canal = Dados & { id: number; portal: boolean }

export function FormCanal({ canal, proximaOrdem = 0 }: { canal?: Canal; proximaOrdem?: number }) {
  const [aberto, setAberto] = useState(false)
  const { pendente, executar } = useAcao()
  const form = useForm<Dados>({
    resolver: zodResolver(esquema),
    values: { nome: canal?.nome ?? "", ordem: canal?.ordem ?? proximaOrdem, ativo: canal?.ativo ?? true },
  })
  const erros = form.formState.errors

  const enviar = form.handleSubmit((dados) =>
    executar(() => salvarCanal({ id: canal?.id, ...dados }), () => {
      setAberto(false)
      if (!canal) form.reset()
    })
  )

  return (
    <Modal
      aberto={aberto}
      aoMudar={setAberto}
      titulo={canal ? "Editar canal" : "Novo canal de origem"}
      descricao="Canais aparecem quando a equipe abre chamado em nome do cliente."
      gatilho={
        canal ? (
          <Button variant="ghost" size="sm" aria-label={`Editar ${canal.nome}`}>
            <Pencil />
            Editar
          </Button>
        ) : (
          <Button>
            <Plus />
            Novo canal
          </Button>
        )
      }
    >
      <form onSubmit={enviar} className="grid gap-4" noValidate>
        <div className="grid gap-4 sm:grid-cols-[1fr_6rem]">
          <Campo rotulo="Nome" placeholder="Telefone" erro={erros.nome?.message} {...form.register("nome")} />
          <Campo rotulo="Ordem" type="number" erro={erros.ordem?.message} {...form.register("ordem", { valueAsNumber: true })} />
        </div>
        <Controller
          control={form.control}
          name="ativo"
          render={({ field }) => (
            <CampoSwitch
              rotulo="Canal ativo"
              descricao={canal?.portal ? "O canal Portal é do sistema e fica sempre ativo." : "Inativo, não aparece na abertura."}
              valor={field.value}
              aoMudar={field.onChange}
              desabilitado={canal?.portal}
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

export function ExcluirCanal({ canal }: { canal: Canal }) {
  const { pendente, executar } = useAcao()
  return (
    <Confirmar
      titulo={`Excluir o canal "${canal.nome}"?`}
      descricao="Canais já usados em chamados não podem ser excluídos; desative-os."
      aoConfirmar={() => executar(() => excluirCanal(canal.id))}
      gatilho={
        <Button variant="ghost" size="sm" disabled={pendente} aria-label={`Excluir ${canal.nome}`}>
          <Trash2 />
        </Button>
      }
    />
  )
}

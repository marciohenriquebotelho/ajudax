"use client"

import { useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { Pencil, Plus } from "lucide-react"
import { Controller, useForm } from "react-hook-form"
import { z } from "zod"

import { deOpcao, opcoesSetor, paraOpcao } from "@/components/admin/opcoes"
import { Campo } from "@/components/campo"
import { BotaoSalvar, CampoSelect, CampoSwitch, Modal, useAcao } from "@/components/formulario"
import { Button } from "@/components/ui/button"
import { DialogFooter } from "@/components/ui/dialog"
import { salvarCategoria } from "./acoes"

const esquema = z.object({
  nome: z.string().trim().min(1, "Informe o nome."),
  setor: z.string(),
  ordem: z.number({ error: "Informe a ordem." }).int("Use um número inteiro."),
  ativo: z.boolean(),
})
type Dados = z.infer<typeof esquema>

export type Categoria = { id: number; nome: string; setor_id: number | null; ordem: number; ativo: boolean }
type SetorOpcao = { id: number; nome: string; ativo: boolean }

export function FormCategoria({
  categoria,
  setores,
  proximaOrdem = 0,
}: {
  categoria?: Categoria
  setores: SetorOpcao[]
  proximaOrdem?: number
}) {
  const [aberto, setAberto] = useState(false)
  const { pendente, executar } = useAcao()
  const form = useForm<Dados>({
    resolver: zodResolver(esquema),
    values: {
      nome: categoria?.nome ?? "",
      setor: deOpcao(categoria?.setor_id),
      ordem: categoria?.ordem ?? proximaOrdem,
      ativo: categoria?.ativo ?? true,
    },
  })
  const erros = form.formState.errors

  const enviar = form.handleSubmit(({ setor, ...dados }) =>
    executar(() => salvarCategoria({ id: categoria?.id, ...dados, setor_id: paraOpcao(setor) }), () => {
      setAberto(false)
      if (!categoria) form.reset()
    })
  )

  return (
    <Modal
      aberto={aberto}
      aoMudar={setAberto}
      titulo={categoria ? "Editar categoria" : "Nova categoria"}
      descricao="A categoria define os prazos de SLA e, se tiver setor, para onde o chamado vai."
      gatilho={
        categoria ? (
          <Button variant="ghost" size="sm" aria-label={`Editar ${categoria.nome}`}>
            <Pencil />
            Editar
          </Button>
        ) : (
          <Button>
            <Plus />
            Nova categoria
          </Button>
        )
      }
    >
      <form onSubmit={enviar} className="grid gap-4" noValidate>
        <div className="grid gap-4 sm:grid-cols-[1fr_6rem]">
          <Campo rotulo="Nome" placeholder="Erro no sistema" erro={erros.nome?.message} {...form.register("nome")} />
          <Campo
            rotulo="Ordem"
            type="number"
            erro={erros.ordem?.message}
            {...form.register("ordem", { valueAsNumber: true })}
          />
        </div>
        <Controller
          control={form.control}
          name="setor"
          render={({ field }) => (
            <CampoSelect
              rotulo="Setor responsável"
              valor={field.value}
              aoMudar={field.onChange}
              opcoes={opcoesSetor(setores, categoria?.setor_id, "Nenhum (usa o do produto)")}
            />
          )}
        />
        <Controller
          control={form.control}
          name="ativo"
          render={({ field }) => (
            <CampoSwitch
              rotulo="Categoria ativa"
              descricao="Inativa, não aparece na abertura nem na reclassificação."
              valor={field.value}
              aoMudar={field.onChange}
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

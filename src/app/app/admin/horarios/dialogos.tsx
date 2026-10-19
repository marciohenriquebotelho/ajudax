"use client"

import { useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { Plus, X } from "lucide-react"
import { Controller, useForm } from "react-hook-form"
import { z } from "zod"

import { Campo } from "@/components/campo"
import { BotaoSalvar, Confirmar, Modal, useAcao } from "@/components/formulario"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { DialogFooter } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { adicionarFeriado, adicionarIntervalo, removerFeriado, removerIntervalo } from "./acoes"

export const DIAS_SEMANA = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"]

const esquemaIntervalo = z
  .object({
    dias: z.array(z.number()).min(1, "Escolha ao menos um dia."),
    inicio: z.string().regex(/^\d{2}:\d{2}$/, "Informe o início."),
    fim: z.string().regex(/^\d{2}:\d{2}$/, "Informe o fim."),
  })
  .refine((d) => d.fim > d.inicio, { message: "O fim deve ser depois do início.", path: ["fim"] })
type DadosIntervalo = z.infer<typeof esquemaIntervalo>

export function NovoIntervalo() {
  const [aberto, setAberto] = useState(false)
  const { pendente, executar } = useAcao()
  const form = useForm<DadosIntervalo>({
    resolver: zodResolver(esquemaIntervalo),
    defaultValues: { dias: [1, 2, 3, 4, 5], inicio: "08:00", fim: "12:00" },
  })
  const erros = form.formState.errors

  const enviar = form.handleSubmit((dados) =>
    executar(() => adicionarIntervalo(dados), () => {
      setAberto(false)
      form.reset()
    })
  )

  return (
    <Modal
      aberto={aberto}
      aoMudar={setAberto}
      titulo="Adicionar horário"
      descricao="Use vários intervalos no mesmo dia para pausas (ex.: 08:00–12:00 e 13:00–18:00)."
      gatilho={
        <Button>
          <Plus />
          Adicionar horário
        </Button>
      }
    >
      <form onSubmit={enviar} className="grid gap-4" noValidate>
        <Controller
          control={form.control}
          name="dias"
          render={({ field }) => (
            <fieldset className="grid gap-2">
              <legend className="mb-2 text-sm font-medium">Dias da semana</legend>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {DIAS_SEMANA.map((nome, dia) => (
                  <Label key={dia} className="flex items-center gap-2 rounded-md border p-2 font-normal">
                    <Checkbox
                      checked={field.value.includes(dia)}
                      onCheckedChange={(marcado) =>
                        field.onChange(marcado ? [...field.value, dia] : field.value.filter((d) => d !== dia))
                      }
                    />
                    {nome}
                  </Label>
                ))}
              </div>
              {erros.dias && <p className="text-xs font-medium text-destructive">{erros.dias.message}</p>}
            </fieldset>
          )}
        />
        <div className="grid grid-cols-2 gap-4">
          <Campo rotulo="Início" type="time" erro={erros.inicio?.message} {...form.register("inicio")} />
          <Campo rotulo="Fim" type="time" erro={erros.fim?.message} {...form.register("fim")} />
        </div>
        <DialogFooter>
          <BotaoSalvar pendente={pendente}>Adicionar</BotaoSalvar>
        </DialogFooter>
      </form>
    </Modal>
  )
}

export function RemoverIntervalo({ id, rotulo }: { id: number; rotulo: string }) {
  const { pendente, executar } = useAcao()
  return (
    <button
      type="button"
      disabled={pendente}
      onClick={() => executar(() => removerIntervalo(id))}
      aria-label={`Remover ${rotulo}`}
      className="rounded-full p-0.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive disabled:opacity-50"
    >
      <X className="size-3.5" />
    </button>
  )
}

const esquemaFeriado = z.object({
  data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Informe a data."),
  descricao: z.string().trim().min(1, "Informe a descrição."),
})
type DadosFeriado = z.infer<typeof esquemaFeriado>

export function NovoFeriado() {
  const [aberto, setAberto] = useState(false)
  const { pendente, executar } = useAcao()
  const form = useForm<DadosFeriado>({
    resolver: zodResolver(esquemaFeriado),
    defaultValues: { data: "", descricao: "" },
  })
  const erros = form.formState.errors

  const enviar = form.handleSubmit((dados) =>
    executar(() => adicionarFeriado(dados), () => {
      setAberto(false)
      form.reset()
    })
  )

  return (
    <Modal
      aberto={aberto}
      aoMudar={setAberto}
      titulo="Novo feriado"
      descricao="Em políticas de horário comercial, o SLA não conta nos feriados."
      gatilho={
        <Button variant="outline">
          <Plus />
          Novo feriado
        </Button>
      }
    >
      <form onSubmit={enviar} className="grid gap-4" noValidate>
        <Campo rotulo="Data" type="date" erro={erros.data?.message} {...form.register("data")} />
        <Campo rotulo="Descrição" placeholder="Natal" erro={erros.descricao?.message} {...form.register("descricao")} />
        <DialogFooter>
          <BotaoSalvar pendente={pendente}>Adicionar</BotaoSalvar>
        </DialogFooter>
      </form>
    </Modal>
  )
}

export function RemoverFeriado({ id, rotulo }: { id: number; rotulo: string }) {
  const { pendente, executar } = useAcao()
  return (
    <Confirmar
      titulo={`Remover o feriado "${rotulo}"?`}
      descricao="Vale para os próximos cálculos de prazo."
      rotuloAcao="Remover"
      aoConfirmar={() => executar(() => removerFeriado(id))}
      gatilho={
        <Button variant="ghost" size="sm" disabled={pendente} aria-label={`Remover ${rotulo}`}>
          <X />
        </Button>
      }
    />
  )
}

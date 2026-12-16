"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Controller, useForm } from "react-hook-form"

import { Campo } from "@/components/campo"
import { avisar, BotaoSalvar, CampoAreaTexto, CampoSelect, CampoSwitch } from "@/components/formulario"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { salvarConferencia } from "../acoes"

type Opcao = { valor: string; rotulo: string }

export type ValoresConferencia = {
  gestorId: string
  devolvidoEm: string
  analiseEm: string
  odometroFinal: string
  situacaoCondizente: boolean
  aptoProxima: boolean
  combustivelAdequado: boolean
  obsEntrega: string
}

const paraNumero = (s: string) => {
  const n = s.replace(/\D/g, "")
  return n ? Number(n) : null
}

export function FormConferencia({
  vistoriaId,
  usuarios,
  valores,
  voltarPara,
}: {
  vistoriaId: number
  usuarios: Opcao[]
  valores: ValoresConferencia
  voltarPara: string
}) {
  const router = useRouter()
  const [pendente, iniciar] = React.useTransition()
  const form = useForm<ValoresConferencia>({ defaultValues: valores })

  const enviar = form.handleSubmit((v) =>
    iniciar(async () => {
      const r = await salvarConferencia({
        id: vistoriaId,
        gestorId: v.gestorId ? Number(v.gestorId) : null,
        devolvidoEm: v.devolvidoEm,
        analiseEm: v.analiseEm,
        odometroFinal: paraNumero(v.odometroFinal),
        situacaoCondizente: v.situacaoCondizente,
        aptoProxima: v.aptoProxima,
        combustivelAdequado: v.combustivelAdequado,
        obsEntrega: v.obsEntrega,
      })
      if (!avisar(r)) return
      router.push(voltarPara)
    })
  )

  return (
    <form onSubmit={enviar} className="grid gap-4" noValidate>
      <Card className="gap-3">
        <CardHeader>
          <CardTitle className="text-sm tracking-wide uppercase">Devolução</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          <Controller
            control={form.control}
            name="gestorId"
            render={({ field }) => (
              <CampoSelect rotulo="Gestor" valor={field.value} aoMudar={field.onChange} opcoes={usuarios} />
            )}
          />
          <Campo rotulo="Devolução" type="datetime-local" {...form.register("devolvidoEm")} />
          <Campo rotulo="Análise" type="datetime-local" {...form.register("analiseEm")} />
          <Campo rotulo="Odômetro final (km)" inputMode="numeric" {...form.register("odometroFinal")} />
        </CardContent>
      </Card>

      <Card className="gap-3">
        <CardHeader>
          <CardTitle className="text-sm tracking-wide uppercase">Checklist de devolução</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3">
          <Controller
            control={form.control}
            name="situacaoCondizente"
            render={({ field }) => (
              <CampoSwitch rotulo="Situação condizente" valor={field.value} aoMudar={field.onChange} />
            )}
          />
          <Controller
            control={form.control}
            name="aptoProxima"
            render={({ field }) => (
              <CampoSwitch rotulo="Apto para próxima viagem" valor={field.value} aoMudar={field.onChange} />
            )}
          />
          <Controller
            control={form.control}
            name="combustivelAdequado"
            render={({ field }) => (
              <CampoSwitch rotulo="Combustível adequado" valor={field.value} aoMudar={field.onChange} />
            )}
          />
          <CampoAreaTexto rotulo="Observações de entrega" rows={3} {...form.register("obsEntrega")} />
        </CardContent>
      </Card>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" asChild>
          <Link href={voltarPara}>Cancelar</Link>
        </Button>
        <BotaoSalvar pendente={pendente}>Registrar conferência</BotaoSalvar>
      </div>
    </form>
  )
}

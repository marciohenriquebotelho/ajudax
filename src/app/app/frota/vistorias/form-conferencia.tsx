"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Controller, useForm } from "react-hook-form"

import { Campo } from "@/components/campo"
import { avisar, BotaoSalvar, CampoSelect, CampoSwitch } from "@/components/formulario"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { salvarConferencia } from "../acoes"

type Opcao = { valor: string; rotulo: string }
export type FotoAlterada = { id: number; nome: string; item: string; url: string | null }

export type ValoresConferencia = {
  gestorId: string
  analiseEm: string
  situacaoCondizente: boolean
  aptoProxima: boolean
  combustivelAdequado: boolean
}

export function FormConferencia({
  vistoriaId,
  usuarios,
  valores,
  devolucaoTexto,
  fotosAlteradas,
  voltarPara,
}: {
  vistoriaId: number
  usuarios: Opcao[]
  valores: ValoresConferencia
  devolucaoTexto: string
  fotosAlteradas: FotoAlterada[]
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
        analiseEm: v.analiseEm,
        situacaoCondizente: v.situacaoCondizente,
        aptoProxima: v.aptoProxima,
        combustivelAdequado: v.combustivelAdequado,
      })
      if (!avisar(r)) return
      router.push(voltarPara)
    })
  )

  return (
    <form onSubmit={enviar} className="grid gap-4" noValidate>
      <Card className="gap-3">
        <CardHeader>
          <CardTitle className="text-sm tracking-wide uppercase">Conferência</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          <Controller
            control={form.control}
            name="gestorId"
            render={({ field }) => (
              <CampoSelect rotulo="Gestor" valor={field.value} aoMudar={field.onChange} opcoes={usuarios} />
            )}
          />
          <Campo rotulo="Análise" type="datetime-local" {...form.register("analiseEm")} />
          <div className="grid gap-1.5">
            <span className="text-sm font-medium">Devolução</span>
            <div className="flex h-9 items-center rounded-md border bg-muted/40 px-3 text-sm text-muted-foreground">
              {devolucaoTexto}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="gap-3">
        <CardHeader>
          <CardTitle className="text-sm tracking-wide uppercase">Checklist de conferência</CardTitle>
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
        </CardContent>
      </Card>

      {fotosAlteradas.length > 0 && (
        <Card className="gap-3">
          <CardHeader>
            <CardTitle className="text-sm tracking-wide uppercase">Fotos dos itens alterados</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="flex flex-wrap gap-3">
              {fotosAlteradas.map((f) => (
                <li key={f.id} className="grid gap-1 text-center">
                  {f.url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={f.url} alt={f.nome} className="size-24 rounded-lg border object-cover" />
                  ) : (
                    <div className="flex size-24 items-center justify-center rounded-lg border p-2 text-center text-xs break-all">
                      {f.nome}
                    </div>
                  )}
                  <span className="text-xs text-muted-foreground">{f.item}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" asChild>
          <Link href={voltarPara}>Cancelar</Link>
        </Button>
        <BotaoSalvar pendente={pendente}>Registrar conferência</BotaoSalvar>
      </div>
    </form>
  )
}

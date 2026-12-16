"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useForm } from "react-hook-form"
import { toast } from "sonner"

import { type AnexoEnviado } from "@/components/chamados/anexos-upload"
import { Campo } from "@/components/campo"
import { avisar, BotaoSalvar } from "@/components/formulario"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { type ItemChecklist, type SituacaoItem } from "@/lib/frota"
import { salvarDevolucao } from "../acoes"
import { ChecklistItens } from "./checklist-itens"

export type ValoresDevolucao = {
  devolvidoEm: string
  odometroFinal: string
  avaliacoes: Record<string, { situacao: SituacaoItem | ""; observacao: string }>
}

const paraNumero = (s: string) => {
  const n = s.replace(/\D/g, "")
  return n ? Number(n) : null
}

export function FormDevolucao({
  vistoriaId,
  empresaId,
  itens,
  valores,
  voltarPara,
}: {
  vistoriaId: number
  empresaId: number
  itens: ItemChecklist[]
  valores: ValoresDevolucao
  voltarPara: string
}) {
  const router = useRouter()
  const [pendente, iniciar] = React.useTransition()
  const fotosItemRef = React.useRef<Map<string, AnexoEnviado[]>>(new Map())
  const registrarFoto = React.useCallback((codigo: string, lista: AnexoEnviado[]) => {
    fotosItemRef.current.set(codigo, lista)
  }, [])
  const form = useForm<ValoresDevolucao>({ defaultValues: valores })
  const avaliacoes = form.watch("avaliacoes")

  const enviar = form.handleSubmit((v) => {
    const faltam = itens.filter((i) => !v.avaliacoes[i.codigo]?.situacao)
    if (faltam.length) {
      toast.error(`Avalie todos os itens do checklist (faltam ${faltam.length}).`)
      return
    }
    const fotosItens = itens
      .filter((i) => v.avaliacoes[i.codigo]?.situacao === "alterado")
      .flatMap((i) => (fotosItemRef.current.get(i.codigo) ?? []).map((a) => ({ ...a, item: i.codigo })))
    iniciar(async () => {
      const r = await salvarDevolucao({
        id: vistoriaId,
        devolvidoEm: v.devolvidoEm,
        odometroFinal: paraNumero(v.odometroFinal),
        avaliacoes: itens.map((i) => ({
          item: i.codigo,
          situacao: v.avaliacoes[i.codigo].situacao as SituacaoItem,
          observacao: v.avaliacoes[i.codigo].observacao,
        })),
        novasFotos: fotosItens,
      })
      if (!avisar(r) || !r.dados) return
      router.push(`/app/frota/vistorias/${r.dados.id}`)
    })
  })

  return (
    <form onSubmit={enviar} className="grid gap-4" noValidate>
      <Card className="gap-3">
        <CardHeader>
          <CardTitle className="text-sm tracking-wide uppercase">Devolução</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          <Campo rotulo="Data da devolução" type="datetime-local" {...form.register("devolvidoEm")} />
          <Campo rotulo="Odômetro final (km)" inputMode="numeric" {...form.register("odometroFinal")} />
        </CardContent>
      </Card>

      <Card className="gap-3">
        <CardHeader>
          <CardTitle className="text-sm tracking-wide uppercase">Checklist de devolução</CardTitle>
        </CardHeader>
        <CardContent>
          <ChecklistItens
            itens={itens}
            avaliacoes={avaliacoes}
            empresaId={empresaId}
            onMarcar={(c, s) => form.setValue(`avaliacoes.${c}.situacao`, s, { shouldDirty: true })}
            registerObs={(c) => form.register(`avaliacoes.${c}.observacao`)}
            registrarFoto={registrarFoto}
          />
        </CardContent>
      </Card>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" asChild>
          <Link href={voltarPara}>Cancelar</Link>
        </Button>
        <BotaoSalvar pendente={pendente}>Registrar devolução</BotaoSalvar>
      </div>
    </form>
  )
}

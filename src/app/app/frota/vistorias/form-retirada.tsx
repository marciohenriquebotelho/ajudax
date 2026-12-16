"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Controller, useForm } from "react-hook-form"
import { toast } from "sonner"

import { SeletorAnexos, useAnexos, type AnexoEnviado } from "@/components/chamados/anexos-upload"
import { Campo } from "@/components/campo"
import { avisar, BotaoSalvar, CampoAreaTexto, CampoSelect } from "@/components/formulario"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { BUCKET_FROTA, type ItemChecklist, type SituacaoItem } from "@/lib/frota"
import { salvarRetirada } from "../acoes"
import { ChecklistItens } from "./checklist-itens"

type Opcao = { valor: string; rotulo: string }
export type ValoresRetirada = {
  chamadoNumero: string
  retiradaEm: string
  odometroInicial: string
  motoristaId: string
  obsRetirada: string
  avaliacoes: Record<string, { situacao: SituacaoItem | ""; observacao: string }>
}

const paraNumero = (s: string) => {
  const n = s.replace(/\D/g, "")
  return n ? Number(n) : null
}

export function FormRetirada({
  vistoriaId,
  empresaId,
  veiculoId,
  veiculoRotulo,
  usuarios,
  itens,
  valores,
  voltarPara,
  chamadoOculto,
}: {
  vistoriaId?: number
  empresaId: number
  veiculoId: number
  veiculoRotulo: string
  usuarios: Opcao[]
  itens: ItemChecklist[]
  valores: ValoresRetirada
  voltarPara: string
  chamadoOculto?: boolean
}) {
  const router = useRouter()
  const [pendente, iniciar] = React.useTransition()
  const anexos = useAnexos(empresaId, BUCKET_FROTA)
  const fotosItemRef = React.useRef<Map<string, AnexoEnviado[]>>(new Map())
  const registrarFoto = React.useCallback((codigo: string, lista: AnexoEnviado[]) => {
    fotosItemRef.current.set(codigo, lista)
  }, [])
  const form = useForm<ValoresRetirada>({ defaultValues: valores })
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
      const r = await salvarRetirada({
        id: vistoriaId,
        veiculoId,
        chamadoNumero: v.chamadoNumero,
        chamadoOculto,
        retiradaEm: v.retiradaEm,
        odometroInicial: paraNumero(v.odometroInicial),
        motoristaId: v.motoristaId ? Number(v.motoristaId) : null,
        obsRetirada: v.obsRetirada,
        avaliacoes: itens.map((i) => ({
          item: i.codigo,
          situacao: v.avaliacoes[i.codigo].situacao as SituacaoItem,
          observacao: v.avaliacoes[i.codigo].observacao,
        })),
        novasFotos: [...anexos.anexos, ...fotosItens],
      })
      if (!avisar(r) || !r.dados) return
      anexos.limpar()
      router.push(`/app/frota/vistorias/${r.dados.id}`)
    })
  })

  return (
    <form onSubmit={enviar} className="grid gap-4" noValidate>
      <Card className="gap-3">
        <CardHeader>
          <CardTitle className="text-sm tracking-wide uppercase">Retirada · {veiculoRotulo}</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          <Campo
            rotulo="Chamado"
            placeholder={chamadoOculto ? "Vinculado (sem acesso)" : "HD-10482"}
            {...form.register("chamadoNumero")}
          />
          <Campo rotulo="Data da retirada" type="datetime-local" {...form.register("retiradaEm")} />
          <Campo rotulo="Odômetro inicial (km)" inputMode="numeric" {...form.register("odometroInicial")} />
          <Controller
            control={form.control}
            name="motoristaId"
            render={({ field }) => (
              <CampoSelect rotulo="Motorista" valor={field.value} aoMudar={field.onChange} opcoes={usuarios} />
            )}
          />
          <div className="sm:col-span-2 lg:col-span-3 xl:col-span-4">
            <CampoAreaTexto rotulo="Observações" rows={3} {...form.register("obsRetirada")} />
          </div>
        </CardContent>
      </Card>

      <Card className="gap-3">
        <CardHeader>
          <CardTitle className="text-sm tracking-wide uppercase">Checklist de retirada</CardTitle>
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

      <Card className="gap-3">
        <CardHeader>
          <CardTitle className="text-sm tracking-wide uppercase">Imagens</CardTitle>
        </CardHeader>
        <CardContent>
          <SeletorAnexos controle={anexos} rotulo="Adicionar fotos" aceitar="image/*" />
        </CardContent>
      </Card>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" asChild>
          <Link href={voltarPara}>Cancelar</Link>
        </Button>
        <BotaoSalvar pendente={pendente} disabled={pendente || anexos.enviando}>
          {vistoriaId ? "Salvar retirada" : "Registrar retirada"}
        </BotaoSalvar>
      </div>
    </form>
  )
}

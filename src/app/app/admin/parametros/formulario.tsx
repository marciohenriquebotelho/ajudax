"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { Controller, useForm } from "react-hook-form"
import { z } from "zod"

import { Campo } from "@/components/campo"
import { BotaoSalvar, CampoSelect, useAcao, type Opcao } from "@/components/formulario"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { REGRAS_DISTRIBUICAO, UNIDADES_TEMPO } from "@/lib/dominios"
import { salvarParametros } from "./acoes"

const inteiro = (msg: string) => z.number({ error: msg }).int("Use um número inteiro.")

const esquema = z.object({
  regra_distribuicao: z.enum(REGRAS_DISTRIBUICAO, { error: "Escolha a regra." }),
  dias_reabertura: inteiro("Informe os dias.").min(0, "Use 0 ou mais.").max(365, "Máximo de 365 dias."),
  aviso_sla_valor: inteiro("Informe a antecedência.").positive("Deve ser maior que zero."),
  aviso_sla_unidade: z.enum(UNIDADES_TEMPO, { error: "Escolha a unidade." }),
  prefixo_protocolo: z.string().trim().regex(/^[A-Za-z0-9]{1,6}$/, "Use de 1 a 6 letras ou números."),
})
type Dados = z.infer<typeof esquema>

export type Parametros = {
  regra_distribuicao: string
  dias_reabertura: number
  aviso_sla_valor: number
  aviso_sla_unidade: string
  prefixo_protocolo: string
}

export function FormParametros({
  parametros,
  regras,
  unidades,
}: {
  parametros: Parametros
  regras: Opcao[]
  unidades: Opcao[]
}) {
  const { pendente, executar } = useAcao()
  const form = useForm<Dados>({
    resolver: zodResolver(esquema),
    values: {
      regra_distribuicao: parametros.regra_distribuicao as Dados["regra_distribuicao"],
      dias_reabertura: parametros.dias_reabertura,
      aviso_sla_valor: parametros.aviso_sla_valor,
      aviso_sla_unidade: parametros.aviso_sla_unidade as Dados["aviso_sla_unidade"],
      prefixo_protocolo: parametros.prefixo_protocolo,
    },
  })
  const erros = form.formState.errors

  const enviar = form.handleSubmit((dados) => executar(() => salvarParametros(dados)))

  return (
    <form onSubmit={enviar} noValidate className="grid gap-5 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Distribuição</CardTitle>
          <CardDescription>Como os chamados novos chegam aos atendentes disponíveis do setor.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          <Controller
            control={form.control}
            name="regra_distribuicao"
            render={({ field }) => (
              <CampoSelect
                rotulo="Regra de distribuição"
                valor={field.value}
                aoMudar={field.onChange}
                opcoes={regras}
                erro={erros.regra_distribuicao?.message}
                ajuda={regras.find((r) => r.valor === field.value)?.descricao}
              />
            )}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Reabertura</CardTitle>
          <CardDescription>Por quantos dias corridos, depois de concluído, o solicitante pode reabrir o chamado.</CardDescription>
        </CardHeader>
        <CardContent>
          <Campo
            rotulo="Reabrir até (dias após concluir)"
            className="max-w-40"
            type="number"
            min={0}
            max={365}
            erro={erros.dias_reabertura?.message}
            {...form.register("dias_reabertura", { valueAsNumber: true })}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Aviso de SLA</CardTitle>
          <CardDescription>Quanto antes do vencimento o chamado passa a &quot;próximo do vencimento&quot;.</CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-[1fr_10rem] gap-4">
          <Campo
            rotulo="Antecedência"
            type="number"
            min={1}
            erro={erros.aviso_sla_valor?.message}
            {...form.register("aviso_sla_valor", { valueAsNumber: true })}
          />
          <Controller
            control={form.control}
            name="aviso_sla_unidade"
            render={({ field }) => (
              <CampoSelect
                rotulo="Unidade"
                valor={field.value}
                aoMudar={field.onChange}
                opcoes={unidades}
                erro={erros.aviso_sla_unidade?.message}
              />
            )}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Protocolo</CardTitle>
          <CardDescription>Prefixo dos números de chamado (ex.: HD-10482). Vale para os próximos chamados.</CardDescription>
        </CardHeader>
        <CardContent>
          <Campo
            rotulo="Prefixo"
            className="max-w-40 uppercase"
            maxLength={6}
            erro={erros.prefixo_protocolo?.message}
            {...form.register("prefixo_protocolo")}
          />
        </CardContent>
      </Card>

      <CardFooter className="justify-end px-0 lg:col-span-2">
        <BotaoSalvar pendente={pendente}>Salvar parâmetros</BotaoSalvar>
      </CardFooter>
    </form>
  )
}

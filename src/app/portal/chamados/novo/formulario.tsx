"use client"

import { useTransition } from "react"
import { useRouter } from "next/navigation"
import { zodResolver } from "@hookform/resolvers/zod"
import { Link2 } from "lucide-react"
import { Controller, useForm } from "react-hook-form"
import { z } from "zod"

import { NENHUM } from "@/components/admin/opcoes"
import { Campo } from "@/components/campo"
import { SeletorAnexos, useAnexos } from "@/components/chamados/anexos-upload"
import { avisar, BotaoSalvar, CampoAreaTexto, CampoSelect, type Opcao } from "@/components/formulario"
import { Card, CardContent } from "@/components/ui/card"
import { abrirChamadoPortal } from "../acoes"

const esquema = z.object({
  produto: z.string().min(1, "Escolha o produto."),
  categoria: z.string().min(1, "Escolha a categoria."),
  prioridade: z.string(),
  assunto: z.string().trim().min(3, "O assunto precisa de pelo menos 3 caracteres.").max(200, "Use até 200 caracteres."),
  descricao: z.string().trim().min(1, "Descreva o problema."),
})
type Dados = z.infer<typeof esquema>

export function FormAbertura({
  empresaId,
  produtos,
  categorias,
  prioridades,
  relacionado,
}: {
  empresaId: number
  produtos: Opcao[]
  categorias: Opcao[]
  prioridades: Opcao[]
  relacionado: { id: number; numero: string } | null
}) {
  const router = useRouter()
  const [pendente, iniciar] = useTransition()
  const anexos = useAnexos(empresaId)
  const form = useForm<Dados>({
    resolver: zodResolver(esquema),
    defaultValues: {
      produto: produtos.length === 1 ? produtos[0].valor : "",
      categoria: "",
      prioridade: NENHUM,
      assunto: "",
      descricao: "",
    },
  })
  const erros = form.formState.errors

  const enviar = form.handleSubmit((d) =>
    iniciar(async () => {
      const r = await abrirChamadoPortal({
        produto: Number(d.produto),
        categoria: Number(d.categoria),
        prioridade: d.prioridade === NENHUM ? null : Number(d.prioridade),
        assunto: d.assunto,
        descricao: d.descricao,
        relacionado: relacionado?.id ?? null,
        anexos: anexos.anexos,
      })
      if (avisar(r) && r.dados) {
        // O Next mantém o estado da página ao navegar: limpa para o próximo chamado
        form.reset()
        anexos.limpar()
        router.push(`/portal/chamados/${r.dados}`)
      }
    })
  )

  return (
    <Card>
      <CardContent>
        <form onSubmit={enviar} className="grid gap-4" noValidate autoComplete="off">
          {relacionado && (
            <p className="flex items-center gap-2 rounded-lg bg-secondary px-3 py-2 text-sm text-secondary-foreground">
              <Link2 className="size-4" />
              Vinculado ao chamado <strong>{relacionado.numero}</strong>
            </p>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <Controller
              control={form.control}
              name="produto"
              render={({ field }) => (
                <CampoSelect
                  rotulo="Produto"
                  valor={field.value}
                  aoMudar={field.onChange}
                  opcoes={produtos}
                  placeholder="Qual sistema?"
                  erro={erros.produto?.message}
                />
              )}
            />
            <Controller
              control={form.control}
              name="categoria"
              render={({ field }) => (
                <CampoSelect
                  rotulo="Categoria"
                  valor={field.value}
                  aoMudar={field.onChange}
                  opcoes={categorias}
                  placeholder="Tipo de solicitação"
                  erro={erros.categoria?.message}
                />
              )}
            />
          </div>
          <Campo
            rotulo="Assunto"
            placeholder="Resumo em uma linha"
            maxLength={200}
            erro={erros.assunto?.message}
            {...form.register("assunto")}
          />
          <CampoAreaTexto
            rotulo="Descrição"
            rows={12}
            className="min-h-64 resize-y"
            placeholder="O que aconteceu, onde, desde quando e o que você esperava que acontecesse."
            erro={erros.descricao?.message}
            {...form.register("descricao")}
          />
          <Controller
            control={form.control}
            name="prioridade"
            render={({ field }) => (
              <CampoSelect
                rotulo="Prioridade"
                valor={field.value}
                aoMudar={field.onChange}
                opcoes={[{ valor: NENHUM, rotulo: "Deixar a equipe definir" }, ...prioridades]}
                className="sm:max-w-xs"
              />
            )}
          />
          <SeletorAnexos controle={anexos} />
          <div className="flex justify-end">
            <BotaoSalvar pendente={pendente} disabled={pendente || anexos.enviando} size="lg" className="w-full sm:w-auto">
              Abrir chamado
            </BotaoSalvar>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}

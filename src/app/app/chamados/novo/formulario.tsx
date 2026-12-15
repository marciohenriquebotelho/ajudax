"use client"

import { useTransition } from "react"
import { useRouter } from "next/navigation"
import { zodResolver } from "@hookform/resolvers/zod"
import { Controller, useForm, useWatch } from "react-hook-form"
import { z } from "zod"

import { NENHUM } from "@/components/admin/opcoes"
import { Campo } from "@/components/campo"
import { SeletorAnexos, useAnexos } from "@/components/chamados/anexos-upload"
import { BotaoIAjudax } from "@/components/chamados/botao-iajudax"
import { avisar, BotaoSalvar, CampoAreaTexto, CampoSelect, type Opcao } from "@/components/formulario"
import { Card, CardContent } from "@/components/ui/card"
import { abrirEmNomeDoCliente } from "../acoes"

const esquema = z.object({
  cliente: z.string().min(1, "Escolha o cliente."),
  solicitante: z.string().min(1, "Escolha o solicitante."),
  canal: z.string().min(1, "Escolha o canal."),
  produto: z.string().min(1, "Escolha o produto."),
  categoria: z.string().min(1, "Escolha a categoria."),
  prioridade: z.string(),
  assunto: z.string().trim().min(3, "O assunto precisa de pelo menos 3 caracteres.").max(200, "Use até 200 caracteres."),
  descricao: z.string().trim().min(1, "Descreva a solicitação."),
})
type Dados = z.infer<typeof esquema>

export type ClienteAbertura = {
  id: number
  nome: string
  solicitantes: { id: number; nome: string }[]
  produtos: number[]
}

export function FormAberturaInterna({
  empresaId,
  clientes,
  produtos,
  categorias,
  prioridades,
  canais,
}: {
  empresaId: number
  clientes: ClienteAbertura[]
  produtos: { id: number; nome: string }[]
  categorias: Opcao[]
  prioridades: Opcao[]
  canais: Opcao[]
}) {
  const router = useRouter()
  const [pendente, iniciar] = useTransition()
  const anexos = useAnexos(empresaId)
  const form = useForm<Dados>({
    resolver: zodResolver(esquema),
    defaultValues: {
      cliente: "",
      solicitante: "",
      canal: canais[0]?.valor ?? "",
      produto: "",
      categoria: "",
      prioridade: NENHUM,
      assunto: "",
      descricao: "",
    },
  })
  const erros = form.formState.errors
  const clienteId = useWatch({ control: form.control, name: "cliente" })
  const cliente = clientes.find((c) => String(c.id) === clienteId)
  const opcoesSolicitante = (cliente?.solicitantes ?? []).map((s) => ({ valor: String(s.id), rotulo: s.nome }))
  const opcoesProduto = produtos
    .filter((p) => cliente?.produtos.includes(p.id))
    .map((p) => ({ valor: String(p.id), rotulo: p.nome }))

  const enviar = form.handleSubmit((d) =>
    iniciar(async () => {
      const r = await abrirEmNomeDoCliente({
        solicitante: Number(d.solicitante),
        canal: Number(d.canal),
        produto: Number(d.produto),
        categoria: Number(d.categoria),
        prioridade: d.prioridade === NENHUM ? null : Number(d.prioridade),
        assunto: d.assunto,
        descricao: d.descricao,
        anexos: anexos.anexos,
      })
      if (avisar(r) && r.dados) {
        // O Next mantém o estado da página ao navegar: limpa para o próximo chamado
        form.reset()
        anexos.limpar()
        router.push(`/app/chamados/${r.dados}`)
      }
    })
  )

  return (
    <Card>
      <CardContent>
        <form onSubmit={enviar} className="grid gap-4" noValidate autoComplete="off">
          <div className="grid gap-4 md:grid-cols-3">
            <Controller
              control={form.control}
              name="cliente"
              render={({ field }) => (
                <CampoSelect
                  rotulo="Cliente"
                  valor={field.value}
                  aoMudar={(v) => {
                    field.onChange(v)
                    const novo = clientes.find((c) => String(c.id) === v)
                    form.setValue("solicitante", novo?.solicitantes.length === 1 ? String(novo.solicitantes[0].id) : "")
                    form.setValue("produto", novo?.produtos.length === 1 ? String(novo.produtos[0]) : "")
                  }}
                  opcoes={clientes.map((c) => ({ valor: String(c.id), rotulo: c.nome }))}
                  erro={erros.cliente?.message}
                />
              )}
            />
            <Controller
              control={form.control}
              name="solicitante"
              render={({ field }) => (
                <CampoSelect
                  rotulo="Solicitante"
                  valor={field.value}
                  aoMudar={field.onChange}
                  opcoes={opcoesSolicitante}
                  desabilitado={!cliente}
                  placeholder={cliente && !opcoesSolicitante.length ? "Cliente sem solicitantes" : "Selecione"}
                  erro={erros.solicitante?.message}
                />
              )}
            />
            <Controller
              control={form.control}
              name="canal"
              render={({ field }) => (
                <CampoSelect
                  rotulo="Canal de origem"
                  valor={field.value}
                  aoMudar={field.onChange}
                  opcoes={canais}
                  erro={erros.canal?.message}
                />
              )}
            />
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            <Controller
              control={form.control}
              name="produto"
              render={({ field }) => (
                <CampoSelect
                  rotulo="Produto"
                  valor={field.value}
                  aoMudar={field.onChange}
                  opcoes={opcoesProduto}
                  desabilitado={!cliente}
                  placeholder={cliente && !opcoesProduto.length ? "Nenhum produto contratado" : "Selecione"}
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
                  erro={erros.categoria?.message}
                />
              )}
            />
            <Controller
              control={form.control}
              name="prioridade"
              render={({ field }) => (
                <CampoSelect
                  rotulo="Prioridade"
                  valor={field.value}
                  aoMudar={field.onChange}
                  opcoes={[{ valor: NENHUM, rotulo: "Padrão da empresa" }, ...prioridades]}
                />
              )}
            />
          </div>
          <Campo rotulo="Assunto" maxLength={200} erro={erros.assunto?.message} {...form.register("assunto")} />
          <CampoAreaTexto
            rotulo="Descrição"
            rows={12}
            className="min-h-64 resize-y"
            placeholder="Registre o que o cliente relatou."
            erro={erros.descricao?.message}
            {...form.register("descricao")}
          />
          <BotaoIAjudax
            obterTexto={() => form.getValues("descricao")}
            aoPadronizar={(t) => form.setValue("descricao", t, { shouldValidate: true })}
          />
          <SeletorAnexos controle={anexos} />
          <div className="flex justify-end">
            <BotaoSalvar pendente={pendente} disabled={pendente || anexos.enviando}>
              Abrir chamado
            </BotaoSalvar>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}

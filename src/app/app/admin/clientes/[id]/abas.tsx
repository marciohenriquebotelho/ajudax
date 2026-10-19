"use client"

import { useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { Mail, Pencil, UserPlus } from "lucide-react"
import { Controller, useForm } from "react-hook-form"
import { z } from "zod"

import { NENHUM } from "@/components/admin/opcoes"
import { Campo } from "@/components/campo"
import { BotaoSalvar, CampoSelect, CampoSwitch, Modal, useAcao, type Opcao } from "@/components/formulario"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { DialogFooter } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import {
  atualizarSolicitante,
  convidarSolicitante,
  definirPoliticaCliente,
  reenviarConviteSolicitante,
  salvarProdutosCliente,
} from "../acoes"

// ---------------------------------------------------------------------------
// Solicitantes

const esquemaConvite = z.object({
  nome: z.string().trim().min(1, "Informe o nome."),
  email: z.email("Informe um e-mail válido."),
  telefone: z.string(),
  gerente: z.boolean(),
})
type DadosConvite = z.infer<typeof esquemaConvite>

function SwitchGerente({ valor, aoMudar }: { valor: boolean; aoMudar: (v: boolean) => void }) {
  return (
    <CampoSwitch
      rotulo="Gerente do cliente"
      descricao="Vê e acompanha todos os chamados do cliente no portal, não só os próprios."
      valor={valor}
      aoMudar={aoMudar}
    />
  )
}

export function ConvidarSolicitante({ clienteId, desabilitado }: { clienteId: number; desabilitado?: boolean }) {
  const [aberto, setAberto] = useState(false)
  const { pendente, executar } = useAcao()
  const form = useForm<DadosConvite>({
    resolver: zodResolver(esquemaConvite),
    defaultValues: { nome: "", email: "", telefone: "", gerente: false },
  })
  const erros = form.formState.errors

  const enviar = form.handleSubmit((dados) =>
    executar(() => convidarSolicitante({ clienteId, ...dados }), () => {
      setAberto(false)
      form.reset()
    })
  )

  return (
    <Modal
      aberto={aberto}
      aoMudar={setAberto}
      titulo="Convidar solicitante"
      descricao="A pessoa recebe um e-mail para definir a senha e acessar o portal."
      gatilho={
        <Button disabled={desabilitado}>
          <UserPlus />
          Convidar solicitante
        </Button>
      }
    >
      <form onSubmit={enviar} className="grid gap-4" noValidate>
        <Campo rotulo="Nome" erro={erros.nome?.message} {...form.register("nome")} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo rotulo="E-mail" type="email" erro={erros.email?.message} {...form.register("email")} />
          <Campo rotulo="Telefone (opcional)" type="tel" {...form.register("telefone")} />
        </div>
        <Controller
          control={form.control}
          name="gerente"
          render={({ field }) => <SwitchGerente valor={field.value} aoMudar={field.onChange} />}
        />
        <DialogFooter>
          <BotaoSalvar pendente={pendente}>Enviar convite</BotaoSalvar>
        </DialogFooter>
      </form>
    </Modal>
  )
}

const esquemaEdicao = z.object({
  nome: z.string().trim().min(1, "Informe o nome."),
  telefone: z.string(),
  gerente: z.boolean(),
  ativo: z.boolean(),
})
type DadosEdicao = z.infer<typeof esquemaEdicao>

export type Solicitante = {
  id: number
  nome: string
  email: string
  telefone: string | null
  gerente: boolean
  ativo: boolean
}

export function EditarSolicitante({ solicitante }: { solicitante: Solicitante }) {
  const [aberto, setAberto] = useState(false)
  const { pendente, executar } = useAcao()
  const form = useForm<DadosEdicao>({
    resolver: zodResolver(esquemaEdicao),
    values: {
      nome: solicitante.nome,
      telefone: solicitante.telefone ?? "",
      gerente: solicitante.gerente,
      ativo: solicitante.ativo,
    },
  })

  const enviar = form.handleSubmit((dados) =>
    executar(() => atualizarSolicitante({ id: solicitante.id, ...dados }), () => setAberto(false))
  )

  return (
    <Modal
      aberto={aberto}
      aoMudar={setAberto}
      titulo="Editar solicitante"
      descricao={solicitante.email}
      gatilho={
        <Button variant="ghost" size="sm" aria-label={`Editar ${solicitante.nome}`}>
          <Pencil />
          Editar
        </Button>
      }
    >
      <form onSubmit={enviar} className="grid gap-4" noValidate>
        <Campo rotulo="Nome" erro={form.formState.errors.nome?.message} {...form.register("nome")} />
        <Campo rotulo="Telefone (opcional)" type="tel" {...form.register("telefone")} />
        <Controller
          control={form.control}
          name="gerente"
          render={({ field }) => <SwitchGerente valor={field.value} aoMudar={field.onChange} />}
        />
        <Controller
          control={form.control}
          name="ativo"
          render={({ field }) => (
            <CampoSwitch
              rotulo="Acesso ativo"
              descricao="Inativo, não entra no portal."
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

export function ReenviarConviteSolicitante({ email }: { email: string }) {
  const { pendente, executar } = useAcao()
  return (
    <Button
      variant="ghost"
      size="sm"
      disabled={pendente}
      onClick={() => executar(() => reenviarConviteSolicitante(email))}
    >
      <Mail />
      Reenviar
    </Button>
  )
}

// ---------------------------------------------------------------------------
// Produtos contratados

export function ProdutosContratados({
  clienteId,
  produtos,
  contratados,
}: {
  clienteId: number
  produtos: { id: number; nome: string; ativo: boolean }[]
  contratados: number[]
}) {
  const [selecionados, setSelecionados] = useState(contratados)
  const { pendente, executar } = useAcao()
  const visiveis = produtos.filter((p) => p.ativo || contratados.includes(p.id))
  const alterado =
    selecionados.length !== contratados.length || selecionados.some((id) => !contratados.includes(id))

  if (visiveis.length === 0) {
    return <p className="text-sm text-muted-foreground">Nenhum produto ativo cadastrado. Cadastre em Configurações › Produtos.</p>
  }

  return (
    <div className="grid max-w-2xl gap-4">
      <p className="text-sm text-muted-foreground">
        O solicitante só consegue abrir chamado para os produtos marcados.
      </p>
      <div className="grid gap-2 sm:grid-cols-2">
        {visiveis.map((p) => (
          <Label key={p.id} className="flex items-center gap-2 rounded-md border p-3 font-normal">
            <Checkbox
              checked={selecionados.includes(p.id)}
              onCheckedChange={(marcado) =>
                setSelecionados((s) => (marcado ? [...s, p.id] : s.filter((id) => id !== p.id)))
              }
            />
            {p.nome}
            {!p.ativo && <span className="text-xs text-muted-foreground">(inativo)</span>}
          </Label>
        ))}
      </div>
      <div className="flex justify-end">
        <Button
          disabled={pendente || !alterado}
          onClick={() => executar(() => salvarProdutosCliente({ clienteId, produtos: selecionados }))}
        >
          Salvar produtos
        </Button>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Política de SLA

export function PoliticaCliente({
  clienteId,
  atual,
  politicas,
  padraoNome,
}: {
  clienteId: number
  atual: number | null
  politicas: Opcao[]
  padraoNome?: string
}) {
  const [valor, setValor] = useState(atual ? String(atual) : NENHUM)
  const { pendente, executar } = useAcao()

  return (
    <div className="grid max-w-md gap-4">
      <CampoSelect
        rotulo="Política de SLA"
        valor={valor}
        aoMudar={setValor}
        opcoes={[
          { valor: NENHUM, rotulo: `Usar a padrão${padraoNome ? ` (${padraoNome})` : ""}` },
          ...politicas,
        ]}
        ajuda="Categorias sem prazo na política do cliente usam o prazo da política padrão. Vale para chamados novos e reclassificados."
      />
      <div className="flex justify-end">
        <Button
          disabled={pendente || valor === (atual ? String(atual) : NENHUM)}
          onClick={() => executar(() => definirPoliticaCliente(clienteId, valor === NENHUM ? null : Number(valor)))}
        >
          Salvar política
        </Button>
      </div>
    </div>
  )
}

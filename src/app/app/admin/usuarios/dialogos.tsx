"use client"

import { useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { Mail, Pencil, UserPlus } from "lucide-react"
import { Controller, useForm, useWatch } from "react-hook-form"
import { z } from "zod"

import { SeletorSetores } from "@/components/admin/seletor-setores"
import { Campo } from "@/components/campo"
import { BotaoSalvar, CampoSelect, CampoSwitch, Modal, useAcao, type Opcao } from "@/components/formulario"
import { Button } from "@/components/ui/button"
import { DialogFooter } from "@/components/ui/dialog"
import { PERFIS } from "@/lib/dominios"
import { atualizarMembro, convidarMembro, reenviarConviteMembro } from "./acoes"

type SetorOpcao = { id: number; nome: string; ativo: boolean }

const base = {
  nome: z.string().trim().min(1, "Informe o nome."),
  perfil: z.enum(PERFIS, { error: "Escolha o perfil." }),
  setores: z.array(z.number()),
}
const comSetor = (d: { perfil: string; setores: number[] }) => d.perfil === "administrador" || d.setores.length > 0
const msgSetor = { message: "Escolha ao menos um setor.", path: ["setores"] }

const esquemaConvite = z.object({ ...base, email: z.email("Informe um e-mail válido.") }).refine(comSetor, msgSetor)
type DadosConvite = z.infer<typeof esquemaConvite>

export function ConvidarMembro({ setores, perfis }: { setores: SetorOpcao[]; perfis: Opcao[] }) {
  const [aberto, setAberto] = useState(false)
  const { pendente, executar } = useAcao()
  const form = useForm<DadosConvite>({
    resolver: zodResolver(esquemaConvite),
    defaultValues: { nome: "", email: "", perfil: "atendente", setores: [] },
  })
  const [perfil, selecionados] = useWatch({ control: form.control, name: ["perfil", "setores"] })
  const erros = form.formState.errors

  const enviar = form.handleSubmit((dados) =>
    executar(() => convidarMembro(dados), () => {
      setAberto(false)
      form.reset()
    })
  )

  return (
    <Modal
      aberto={aberto}
      aoMudar={setAberto}
      titulo="Convidar para a equipe"
      descricao="A pessoa recebe um e-mail para definir a senha e entrar."
      gatilho={
        <Button>
          <UserPlus />
          Convidar
        </Button>
      }
    >
      <form onSubmit={enviar} className="grid gap-4" noValidate>
        <Campo rotulo="Nome" erro={erros.nome?.message} {...form.register("nome")} />
        <Campo rotulo="E-mail" type="email" erro={erros.email?.message} {...form.register("email")} />
        <CamposPerfilSetores
          perfil={perfil}
          aoMudarPerfil={(v) => form.setValue("perfil", v as DadosConvite["perfil"], { shouldValidate: true })}
          selecionados={selecionados}
          aoMudarSetores={(v) => form.setValue("setores", v, { shouldValidate: form.formState.isSubmitted })}
          erroPerfil={form.formState.errors.perfil?.message}
          erroSetores={form.formState.errors.setores?.message ?? form.formState.errors.root?.message}
          perfis={perfis}
          setores={setores}
        />
        <DialogFooter>
          <BotaoSalvar pendente={pendente}>Enviar convite</BotaoSalvar>
        </DialogFooter>
      </form>
    </Modal>
  )
}

const esquemaEdicao = z.object({ ...base, ativo: z.boolean() }).refine(comSetor, msgSetor)
type DadosEdicao = z.infer<typeof esquemaEdicao>

export type Membro = {
  id: number
  nome: string
  email: string
  perfil: string
  ativo: boolean
  setores: number[]
  euMesmo: boolean
}

export function EditarMembro({ membro, setores, perfis }: { membro: Membro; setores: SetorOpcao[]; perfis: Opcao[] }) {
  const [aberto, setAberto] = useState(false)
  const { pendente, executar } = useAcao()
  const form = useForm<DadosEdicao>({
    resolver: zodResolver(esquemaEdicao),
    values: {
      nome: membro.nome,
      perfil: membro.perfil as DadosEdicao["perfil"],
      setores: membro.setores,
      ativo: membro.ativo,
    },
  })
  const [perfil, selecionados] = useWatch({ control: form.control, name: ["perfil", "setores"] })

  const enviar = form.handleSubmit((dados) =>
    executar(() => atualizarMembro({ id: membro.id, ...dados }), () => setAberto(false))
  )

  return (
    <Modal
      aberto={aberto}
      aoMudar={setAberto}
      titulo="Editar usuário"
      descricao={membro.email}
      gatilho={
        <Button variant="ghost" size="sm" aria-label={`Editar ${membro.nome}`}>
          <Pencil />
          Editar
        </Button>
      }
    >
      <form onSubmit={enviar} className="grid gap-4" noValidate>
        <Campo rotulo="Nome" erro={form.formState.errors.nome?.message} {...form.register("nome")} />
        <CamposPerfilSetores
          perfil={perfil}
          aoMudarPerfil={(v) => form.setValue("perfil", v as DadosEdicao["perfil"], { shouldValidate: true })}
          selecionados={selecionados}
          aoMudarSetores={(v) => form.setValue("setores", v, { shouldValidate: form.formState.isSubmitted })}
          erroPerfil={form.formState.errors.perfil?.message}
          erroSetores={form.formState.errors.setores?.message ?? form.formState.errors.root?.message}
          perfis={perfis}
          setores={setores}
        />
        <Controller
          control={form.control}
          name="ativo"
          render={({ field }) => (
            <CampoSwitch
              rotulo="Acesso ativo"
              descricao={
                membro.euMesmo
                  ? "Você não pode desativar o próprio acesso."
                  : "Inativo, não entra no Ajudax nem recebe chamados."
              }
              valor={field.value}
              aoMudar={field.onChange}
              desabilitado={membro.euMesmo}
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

function CamposPerfilSetores({
  perfil,
  aoMudarPerfil,
  selecionados,
  aoMudarSetores,
  erroPerfil,
  erroSetores,
  perfis,
  setores,
}: {
  perfil: string
  aoMudarPerfil: (v: string) => void
  selecionados: number[]
  aoMudarSetores: (v: number[]) => void
  erroPerfil?: string
  erroSetores?: string
  perfis: Opcao[]
  setores: SetorOpcao[]
}) {
  return (
    <>
      <CampoSelect
        rotulo="Perfil"
        valor={perfil}
        aoMudar={aoMudarPerfil}
        opcoes={perfis}
        erro={erroPerfil}
        ajuda={perfis.find((p) => p.valor === perfil)?.descricao}
      />
      <SeletorSetores
        setores={setores}
        valor={selecionados}
        aoMudar={aoMudarSetores}
        erro={erroSetores}
        ajuda={
          perfil === "administrador"
            ? "Administradores veem todos os chamados; setores definem se recebem distribuição."
            : "A pessoa vê e recebe os chamados destes setores."
        }
      />
    </>
  )
}

export function ReenviarConvite({ email }: { email: string }) {
  const { pendente, executar } = useAcao()
  return (
    <Button variant="ghost" size="sm" disabled={pendente} onClick={() => executar(() => reenviarConviteMembro(email))}>
      <Mail />
      Reenviar
    </Button>
  )
}

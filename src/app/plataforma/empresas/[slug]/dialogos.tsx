"use client"

import { useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { KeyRound, Mail, Pencil, UserPlus } from "lucide-react"
import { Controller, useForm, useWatch } from "react-hook-form"
import { z } from "zod"

import { SeletorSetores } from "@/components/admin/seletor-setores"
import { Campo } from "@/components/campo"
import { BotaoSalvar, CampoSelect, CampoSwitch, Modal, useAcao, type Opcao } from "@/components/formulario"
import { Button } from "@/components/ui/button"
import { DialogFooter } from "@/components/ui/dialog"
import { Separator } from "@/components/ui/separator"
import { PERFIS } from "@/lib/dominios"
import { adicionarUsuario, atualizarUsuario, definirSenhaProvisoria, enviarRedefinicao } from "./acoes"

type SetorOpcao = { id: number; nome: string; ativo: boolean }

const senha = z.string().min(8, "Use pelo menos 8 caracteres.").max(72, "Use até 72 caracteres.")
const base = {
  nome: z.string().trim().min(1, "Informe o nome."),
  perfil: z.enum(PERFIS, { error: "Escolha o perfil." }),
  setores: z.array(z.number()),
}
const comSetor = (d: { perfil: string; setores: number[] }) => d.perfil === "administrador" || d.setores.length > 0
const msgSetor = { message: "Escolha ao menos um setor.", path: ["setores"] }

const esquemaNovo = z
  .object({ ...base, email: z.email("Informe um e-mail válido."), senhaProvisoria: senha.or(z.literal("")) })
  .refine(comSetor, msgSetor)
type DadosNovo = z.infer<typeof esquemaNovo>

export function AdicionarUsuario({
  empresaId,
  setores,
  perfis,
}: {
  empresaId: number
  setores: SetorOpcao[]
  perfis: Opcao[]
}) {
  const [aberto, setAberto] = useState(false)
  const { pendente, executar } = useAcao()
  const form = useForm<DadosNovo>({
    resolver: zodResolver(esquemaNovo),
    defaultValues: { nome: "", email: "", perfil: "administrador", setores: [], senhaProvisoria: "" },
  })
  const [perfil, selecionados] = useWatch({ control: form.control, name: ["perfil", "setores"] })
  const erros = form.formState.errors

  const enviar = form.handleSubmit((dados) =>
    executar(() => adicionarUsuario(empresaId, dados), () => {
      setAberto(false)
      form.reset()
    })
  )

  return (
    <Modal
      aberto={aberto}
      aoMudar={setAberto}
      titulo="Adicionar usuário"
      descricao="Sem senha provisória, a pessoa recebe um convite por e-mail para definir a senha."
      gatilho={
        <Button>
          <UserPlus />
          Adicionar usuário
        </Button>
      }
    >
      <form onSubmit={enviar} className="grid gap-4" noValidate>
        <Campo rotulo="Nome" erro={erros.nome?.message} {...form.register("nome")} />
        <Campo rotulo="E-mail" type="email" erro={erros.email?.message} {...form.register("email")} />
        <CamposPerfilSetores
          perfil={perfil}
          aoMudarPerfil={(v) => form.setValue("perfil", v as DadosNovo["perfil"], { shouldValidate: true })}
          selecionados={selecionados}
          aoMudarSetores={(v) => form.setValue("setores", v, { shouldValidate: form.formState.isSubmitted })}
          erroPerfil={erros.perfil?.message}
          erroSetores={erros.setores?.message}
          perfis={perfis}
          setores={setores}
        />
        <Separator />
        <Campo
          rotulo="Senha provisória (opcional)"
          type="password"
          autoComplete="new-password"
          erro={erros.senhaProvisoria?.message}
          {...form.register("senhaProvisoria")}
        />
        <p className="-mt-2 text-xs text-muted-foreground">
          Preenchida, o acesso é criado sem e-mail e a pessoa troca a senha no primeiro acesso.
        </p>
        <DialogFooter>
          <BotaoSalvar pendente={pendente}>Adicionar</BotaoSalvar>
        </DialogFooter>
      </form>
    </Modal>
  )
}

const esquemaEdicao = z.object({ ...base, ativo: z.boolean() }).refine(comSetor, msgSetor)
type DadosEdicao = z.infer<typeof esquemaEdicao>

export type UsuarioEmpresa = {
  id: number
  nome: string
  email: string
  perfil: string
  ativo: boolean
  setores: number[]
}

export function EditarUsuario({
  usuario,
  setores,
  perfis,
}: {
  usuario: UsuarioEmpresa
  setores: SetorOpcao[]
  perfis: Opcao[]
}) {
  const [aberto, setAberto] = useState(false)
  const { pendente, executar } = useAcao()
  const form = useForm<DadosEdicao>({
    resolver: zodResolver(esquemaEdicao),
    values: {
      nome: usuario.nome,
      perfil: usuario.perfil as DadosEdicao["perfil"],
      setores: usuario.setores,
      ativo: usuario.ativo,
    },
  })
  const [perfil, selecionados] = useWatch({ control: form.control, name: ["perfil", "setores"] })
  const erros = form.formState.errors

  const enviar = form.handleSubmit((dados) =>
    executar(() => atualizarUsuario({ id: usuario.id, ...dados }), () => setAberto(false))
  )

  return (
    <Modal
      aberto={aberto}
      aoMudar={setAberto}
      titulo="Editar usuário"
      descricao={usuario.email}
      gatilho={
        <Button variant="ghost" size="sm" aria-label={`Editar ${usuario.nome}`}>
          <Pencil />
          Editar
        </Button>
      }
    >
      <form onSubmit={enviar} className="grid gap-4" noValidate>
        <Campo rotulo="Nome" erro={erros.nome?.message} {...form.register("nome")} />
        <CamposPerfilSetores
          perfil={perfil}
          aoMudarPerfil={(v) => form.setValue("perfil", v as DadosEdicao["perfil"], { shouldValidate: true })}
          selecionados={selecionados}
          aoMudarSetores={(v) => form.setValue("setores", v, { shouldValidate: form.formState.isSubmitted })}
          erroPerfil={erros.perfil?.message}
          erroSetores={erros.setores?.message}
          perfis={perfis}
          setores={setores}
        />
        <Controller
          control={form.control}
          name="ativo"
          render={({ field }) => (
            <CampoSwitch
              rotulo="Acesso ativo"
              descricao="Inativo, não entra no Ajudax nem recebe chamados."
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

const esquemaSenha = z
  .object({ senha, confirmacao: z.string() })
  .refine((d) => d.senha === d.confirmacao, { message: "As senhas não conferem.", path: ["confirmacao"] })
type DadosSenha = z.infer<typeof esquemaSenha>

export function RedefinirSenha({ empresaId, usuario }: { empresaId: number; usuario: { id: number; nome: string; email: string } }) {
  const [aberto, setAberto] = useState(false)
  const email = useAcao()
  const provisoria = useAcao()
  const form = useForm<DadosSenha>({
    resolver: zodResolver(esquemaSenha),
    defaultValues: { senha: "", confirmacao: "" },
  })
  const erros = form.formState.errors

  function fechar() {
    setAberto(false)
    form.reset()
  }

  const enviar = form.handleSubmit((dados) =>
    provisoria.executar(() => definirSenhaProvisoria(empresaId, usuario.id, dados.senha), fechar)
  )

  return (
    <Modal
      aberto={aberto}
      aoMudar={(v) => (v ? setAberto(true) : fechar())}
      titulo="Resetar senha"
      descricao={`${usuario.nome} · ${usuario.email}`}
      gatilho={
        <Button variant="ghost" size="sm" aria-label={`Resetar senha de ${usuario.nome}`}>
          <KeyRound />
          Senha
        </Button>
      }
    >
      <div className="grid gap-4">
        <div className="grid gap-2 rounded-lg border p-3">
          <p className="text-sm font-semibold">Por e-mail</p>
          <p className="text-xs text-muted-foreground">
            A pessoa recebe um link para escolher a nova senha. A senha atual continua valendo até lá.
          </p>
          <Button
            variant="outline"
            className="justify-self-start"
            disabled={email.pendente}
            onClick={() => email.executar(() => enviarRedefinicao(empresaId, usuario.id), fechar)}
          >
            <Mail />
            Enviar e-mail de redefinição
          </Button>
        </div>
        <form onSubmit={enviar} className="grid gap-3 rounded-lg border p-3" noValidate>
          <div className="grid gap-1">
            <p className="text-sm font-semibold">Senha provisória</p>
            <p className="text-xs text-muted-foreground">
              Substitui a senha agora. No próximo acesso, a pessoa precisa trocá-la.
            </p>
          </div>
          <Campo
            rotulo="Nova senha"
            type="password"
            autoComplete="new-password"
            erro={erros.senha?.message}
            {...form.register("senha")}
          />
          <Campo
            rotulo="Confirmar senha"
            type="password"
            autoComplete="new-password"
            erro={erros.confirmacao?.message}
            {...form.register("confirmacao")}
          />
          <BotaoSalvar pendente={provisoria.pendente} className="justify-self-start">
            Definir senha provisória
          </BotaoSalvar>
        </form>
      </div>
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

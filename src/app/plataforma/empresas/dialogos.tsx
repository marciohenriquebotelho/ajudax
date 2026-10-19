"use client"

import { useState, useTransition } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { Loader2, Mail, Pencil, Plus } from "lucide-react"
import { Controller, useForm } from "react-hook-form"
import { toast } from "sonner"
import { z } from "zod"

import { Campo } from "@/components/campo"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { Switch } from "@/components/ui/switch"
import {
  atualizarEmpresa,
  convidarAdministrador,
  criarEmpresa,
  type ResultadoAcao,
} from "./acoes"

const nome = z.string().trim().min(1, "Informe o nome.")
const prefixo = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9]{1,6}$/, "Use de 1 a 6 letras ou números.")
const administrador = {
  adminNome: nome,
  adminEmail: z.email("Informe um e-mail válido."),
}

/** "Software Exemplo Ltda." -> "software-exemplo-ltda" */
function gerarSlug(texto: string) {
  return texto
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
}

/** Mostra o resultado da ação; devolve true quando o modal pode fechar. */
function avisar(r: ResultadoAcao) {
  if (r.erro) {
    toast.error(r.erro)
    return false
  }
  if (r.aviso) toast.warning(r.aviso)
  if (r.ok) toast.success(r.ok)
  return true
}

function BotaoSalvar({ pendente, children }: { pendente: boolean; children: React.ReactNode }) {
  return (
    <Button type="submit" disabled={pendente}>
      {pendente && <Loader2 className="animate-spin" />}
      {children}
    </Button>
  )
}

// ---------------------------------------------------------------------------

const esquemaNova = z.object({
  nome,
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9-]{3,40}$/, "Use de 3 a 40 caracteres: letras minúsculas, números e hífen."),
  prefixo,
  ...administrador,
})
type DadosNova = z.infer<typeof esquemaNova>

export function NovaEmpresa() {
  const [aberto, setAberto] = useState(false)
  const [pendente, iniciar] = useTransition()
  const form = useForm<DadosNova>({
    resolver: zodResolver(esquemaNova),
    defaultValues: { nome: "", slug: "", prefixo: "HD", adminNome: "", adminEmail: "" },
  })
  const erros = form.formState.errors

  const enviar = form.handleSubmit((dados) =>
    iniciar(async () => {
      if (avisar(await criarEmpresa(dados))) {
        setAberto(false)
        form.reset()
      }
    })
  )

  const campoNome = form.register("nome")

  return (
    <Dialog open={aberto} onOpenChange={setAberto}>
      <DialogTrigger asChild>
        <Button>
          <Plus />
          Nova empresa
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Nova empresa</DialogTitle>
          <DialogDescription>
            O administrador recebe um convite por e-mail para definir a senha.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={enviar} className="grid gap-4" noValidate>
          <Campo
            rotulo="Nome"
            placeholder="Software Exemplo Ltda."
            erro={erros.nome?.message}
            {...campoNome}
            onChange={(e) => {
              campoNome.onChange(e)
              if (!form.getFieldState("slug").isDirty) {
                form.setValue("slug", gerarSlug(e.target.value))
              }
            }}
          />
          <div className="grid gap-4 sm:grid-cols-[1fr_8rem]">
            <Campo
              rotulo="Slug"
              placeholder="software-exemplo"
              erro={erros.slug?.message}
              {...form.register("slug")}
            />
            <Campo
              rotulo="Prefixo do protocolo"
              className="uppercase"
              maxLength={6}
              erro={erros.prefixo?.message}
              {...form.register("prefixo")}
            />
          </div>
          <Separator />
          <p className="text-sm font-semibold">Primeiro administrador</p>
          <Campo rotulo="Nome" erro={erros.adminNome?.message} {...form.register("adminNome")} />
          <Campo
            rotulo="E-mail"
            type="email"
            placeholder="admin@empresa.com.br"
            erro={erros.adminEmail?.message}
            {...form.register("adminEmail")}
          />
          <DialogFooter>
            <BotaoSalvar pendente={pendente}>Criar e convidar</BotaoSalvar>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

// ---------------------------------------------------------------------------

const esquemaEdicao = z.object({ nome, prefixo, ativo: z.boolean() })
type DadosEdicao = z.infer<typeof esquemaEdicao>

export function EditarEmpresa({
  empresa,
}: {
  empresa: { id: number; nome: string; slug: string; prefixo: string; ativo: boolean }
}) {
  const [aberto, setAberto] = useState(false)
  const [pendente, iniciar] = useTransition()
  const form = useForm<DadosEdicao>({
    resolver: zodResolver(esquemaEdicao),
    values: { nome: empresa.nome, prefixo: empresa.prefixo, ativo: empresa.ativo },
  })
  const erros = form.formState.errors

  const enviar = form.handleSubmit((dados) =>
    iniciar(async () => {
      if (avisar(await atualizarEmpresa({ id: empresa.id, ...dados }))) setAberto(false)
    })
  )

  return (
    <Dialog open={aberto} onOpenChange={setAberto}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" aria-label={`Editar ${empresa.nome}`}>
          <Pencil />
          Editar
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Editar empresa</DialogTitle>
          <DialogDescription>Slug: {empresa.slug} (não pode ser alterado).</DialogDescription>
        </DialogHeader>
        <form onSubmit={enviar} className="grid gap-4" noValidate>
          <Campo rotulo="Nome" erro={erros.nome?.message} {...form.register("nome")} />
          <Campo
            rotulo="Prefixo do protocolo"
            className="uppercase"
            maxLength={6}
            erro={erros.prefixo?.message}
            {...form.register("prefixo")}
          />
          <Controller
            control={form.control}
            name="ativo"
            render={({ field }) => (
              <div className="flex items-start justify-between gap-4 rounded-lg border p-3">
                <div className="grid gap-1">
                  <Label htmlFor={`ativo-${empresa.id}`}>Empresa ativa</Label>
                  <p className="text-xs text-muted-foreground">
                    Desativada, nenhum usuário da empresa consegue entrar.
                  </p>
                </div>
                <Switch
                  id={`ativo-${empresa.id}`}
                  checked={field.value}
                  onCheckedChange={field.onChange}
                />
              </div>
            )}
          />
          <DialogFooter>
            <BotaoSalvar pendente={pendente}>Salvar</BotaoSalvar>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

// ---------------------------------------------------------------------------

const esquemaConvite = z.object(administrador)
type DadosConvite = z.infer<typeof esquemaConvite>

export function ConvidarAdministrador({ empresa }: { empresa: { id: number; nome: string } }) {
  const [aberto, setAberto] = useState(false)
  const [pendente, iniciar] = useTransition()
  const form = useForm<DadosConvite>({
    resolver: zodResolver(esquemaConvite),
    defaultValues: { adminNome: "", adminEmail: "" },
  })
  const erros = form.formState.errors

  const enviar = form.handleSubmit((dados) =>
    iniciar(async () => {
      if (avisar(await convidarAdministrador(empresa.id, dados))) {
        setAberto(false)
        form.reset()
      }
    })
  )

  return (
    <Dialog open={aberto} onOpenChange={setAberto}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <Mail />
          Convidar administrador
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Convidar administrador</DialogTitle>
          <DialogDescription>{empresa.nome}</DialogDescription>
        </DialogHeader>
        <form onSubmit={enviar} className="grid gap-4" noValidate>
          <Campo rotulo="Nome" erro={erros.adminNome?.message} {...form.register("adminNome")} />
          <Campo
            rotulo="E-mail"
            type="email"
            placeholder="admin@empresa.com.br"
            erro={erros.adminEmail?.message}
            {...form.register("adminEmail")}
          />
          <DialogFooter>
            <BotaoSalvar pendente={pendente}>Enviar convite</BotaoSalvar>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

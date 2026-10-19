"use client"

import { useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { Pencil, Plus } from "lucide-react"
import { Controller, useForm } from "react-hook-form"
import { z } from "zod"

import { deOpcao, opcoesSetor, paraOpcao } from "@/components/admin/opcoes"
import { Campo } from "@/components/campo"
import { BotaoSalvar, CampoAreaTexto, CampoSelect, CampoSwitch, Modal, useAcao } from "@/components/formulario"
import { Button } from "@/components/ui/button"
import { DialogFooter } from "@/components/ui/dialog"
import { salvarProduto } from "./acoes"

const esquema = z.object({
  nome: z.string().trim().min(1, "Informe o nome."),
  descricao: z.string(),
  setor: z.string(),
  ativo: z.boolean(),
})
type Dados = z.infer<typeof esquema>

export type Produto = { id: number; nome: string; descricao: string | null; setor_id: number | null; ativo: boolean }
type SetorOpcao = { id: number; nome: string; ativo: boolean }

export function FormProduto({ produto, setores }: { produto?: Produto; setores: SetorOpcao[] }) {
  const [aberto, setAberto] = useState(false)
  const { pendente, executar } = useAcao()
  const form = useForm<Dados>({
    resolver: zodResolver(esquema),
    values: {
      nome: produto?.nome ?? "",
      descricao: produto?.descricao ?? "",
      setor: deOpcao(produto?.setor_id),
      ativo: produto?.ativo ?? true,
    },
  })

  const enviar = form.handleSubmit(({ setor, ...dados }) =>
    executar(() => salvarProduto({ id: produto?.id, ...dados, setor_id: paraOpcao(setor) }), () => {
      setAberto(false)
      if (!produto) form.reset()
    })
  )

  return (
    <Modal
      aberto={aberto}
      aoMudar={setAberto}
      titulo={produto ? "Editar produto" : "Novo produto"}
      descricao="Sistemas que a empresa vende. O cliente só abre chamado para os produtos que contratou."
      gatilho={
        produto ? (
          <Button variant="ghost" size="sm" aria-label={`Editar ${produto.nome}`}>
            <Pencil />
            Editar
          </Button>
        ) : (
          <Button>
            <Plus />
            Novo produto
          </Button>
        )
      }
    >
      <form onSubmit={enviar} className="grid gap-4" noValidate>
        <Campo rotulo="Nome" placeholder="ERP Clínicas" erro={form.formState.errors.nome?.message} {...form.register("nome")} />
        <CampoAreaTexto rotulo="Descrição (opcional)" rows={3} {...form.register("descricao")} />
        <Controller
          control={form.control}
          name="setor"
          render={({ field }) => (
            <CampoSelect
              rotulo="Setor responsável"
              valor={field.value}
              aoMudar={field.onChange}
              opcoes={opcoesSetor(setores, produto?.setor_id, "Nenhum (usa o da categoria)")}
              ajuda="Usado quando a categoria do chamado não define setor."
            />
          )}
        />
        <Controller
          control={form.control}
          name="ativo"
          render={({ field }) => (
            <CampoSwitch
              rotulo="Produto ativo"
              descricao="Inativo, não aparece na abertura de chamados."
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

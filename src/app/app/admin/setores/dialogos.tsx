"use client"

import { useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { Pencil, Plus } from "lucide-react"
import { Controller, useForm } from "react-hook-form"
import { z } from "zod"

import { deOpcao, NENHUM, paraOpcao } from "@/components/admin/opcoes"
import { Campo } from "@/components/campo"
import { BotaoSalvar, CampoSelect, CampoSwitch, Modal, useAcao, type Opcao } from "@/components/formulario"
import { Button } from "@/components/ui/button"
import { DialogFooter } from "@/components/ui/dialog"
import { salvarSetor } from "./acoes"

const esquema = z.object({
  nome: z.string().trim().min(1, "Informe o nome."),
  ativo: z.boolean(),
  statusPadrao: z.string(),
  pai: z.string(),
})
type Dados = z.infer<typeof esquema>

export type Setor = {
  id: number
  nome: string
  ativo: boolean
  statusPadraoId: number | null
  setorPaiId: number | null
  /** Com subsetores, o setor não pode virar subsetor de outro. */
  temSubsetores: boolean
}

/** Setores principais (os que podem ser pai). */
export type SetorPrincipal = { id: number; nome: string }

/** Status que podem ser padrão de setor: ativos e de atendimento em curso. */
export type OpcaoStatusSetor = { id: number; nome: string; cor: string }

export function FormSetor({
  setor,
  status,
  principais,
  paiPadrao,
}: {
  setor?: Setor
  status: OpcaoStatusSetor[]
  principais: SetorPrincipal[]
  /** "+ Subsetor" de um setor principal: já vem com o pai escolhido. */
  paiPadrao?: SetorPrincipal
}) {
  const [aberto, setAberto] = useState(false)
  const { pendente, executar } = useAcao()
  const form = useForm<Dados>({
    resolver: zodResolver(esquema),
    values: {
      nome: setor?.nome ?? "",
      ativo: setor?.ativo ?? true,
      statusPadrao: deOpcao(setor?.statusPadraoId),
      pai: deOpcao(setor ? setor.setorPaiId : paiPadrao?.id),
    },
  })

  const opcoesStatus: Opcao[] = [
    { valor: NENHUM, rotulo: "Nenhum (mantém o status do chamado)" },
    ...status.map((s) => ({ valor: String(s.id), rotulo: s.nome, cor: s.cor })),
  ]

  const opcoesPai: Opcao[] = [
    { valor: NENHUM, rotulo: "Nenhum (é um setor principal)" },
    ...principais.filter((p) => p.id !== setor?.id).map((p) => ({ valor: String(p.id), rotulo: p.nome })),
  ]

  const enviar = form.handleSubmit(({ statusPadrao, pai, ...dados }) =>
    executar(
      () => salvarSetor({ id: setor?.id, ...dados, setor_pai_id: paraOpcao(pai), statusPadraoId: paraOpcao(statusPadrao) }),
      () => {
        setAberto(false)
        if (!setor) form.reset()
      }
    )
  )

  return (
    <Modal
      aberto={aberto}
      aoMudar={setAberto}
      titulo={setor ? "Editar setor" : paiPadrao ? `Novo subsetor de ${paiPadrao.nome}` : "Novo setor"}
      descricao="Setores agrupam a equipe e recebem os chamados das categorias e produtos ligados a eles."
      gatilho={
        setor ? (
          <Button variant="ghost" size="sm" aria-label={`Editar ${setor.nome}`}>
            <Pencil />
            Editar
          </Button>
        ) : paiPadrao ? (
          <Button variant="ghost" size="sm" aria-label={`Novo subsetor de ${paiPadrao.nome}`}>
            <Plus />
            Subsetor
          </Button>
        ) : (
          <Button>
            <Plus />
            Novo setor
          </Button>
        )
      }
    >
      <form onSubmit={enviar} className="grid gap-4" noValidate>
        <Campo rotulo="Nome" placeholder="Suporte N1" erro={form.formState.errors.nome?.message} {...form.register("nome")} />
        <Controller
          control={form.control}
          name="pai"
          render={({ field }) => (
            <CampoSelect
              rotulo="Pertence a"
              valor={field.value}
              aoMudar={field.onChange}
              opcoes={opcoesPai}
              desabilitado={setor?.temSubsetores}
              ajuda={
                setor?.temSubsetores
                  ? "Este setor tem subsetores, então continua sendo um setor principal."
                  : "Subsetor: quem está no setor principal também vê e atende os chamados dele."
              }
            />
          )}
        />
        <Controller
          control={form.control}
          name="statusPadrao"
          render={({ field }) => (
            <CampoSelect
              rotulo="Status padrão"
              valor={field.value}
              aoMudar={field.onChange}
              opcoes={opcoesStatus}
              ajuda="Quando um chamado é transferido para este setor, ele passa para este status. Não vale para chamados concluídos ou cancelados."
            />
          )}
        />
        <Controller
          control={form.control}
          name="ativo"
          render={({ field }) => (
            <CampoSwitch
              rotulo="Setor ativo"
              descricao="Inativo, não aparece para novas categorias, produtos e usuários."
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

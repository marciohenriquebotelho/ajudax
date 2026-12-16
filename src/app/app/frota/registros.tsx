"use client"

import { useState, useTransition } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { Pencil, Plus } from "lucide-react"
import { Controller, useForm } from "react-hook-form"
import { z } from "zod"

import { Campo } from "@/components/campo"
import { avisar, BotaoSalvar, CampoAreaTexto, CampoSelect, Modal, type Opcao } from "@/components/formulario"
import { Button } from "@/components/ui/button"
import { DialogFooter } from "@/components/ui/dialog"
import { OPCOES_SITUACAO_MULTA, OPCOES_TIPO_MANUTENCAO } from "@/lib/frota"
import { salvarManutencao, salvarMulta } from "./acoes"

const paraNumero = (v: string) => (v.trim() ? Number(v.replace(/\./g, "").replace(",", ".")) : null)
const hoje = () => new Date().toISOString().slice(0, 10)

// ---------------------------------------------------------------------
// Manutenção
// ---------------------------------------------------------------------

const esquemaManutencao = z.object({
  tipo: z.string().min(1, "Escolha o tipo."),
  descricao: z.string().trim().min(1, "Descreva a manutenção."),
  data: z.string().min(1, "Informe a data."),
  km: z.string().regex(/^\d*$/, "Use só números."),
  valor: z.string(),
  fornecedor: z.string(),
  obs: z.string(),
})
type DadosManutencao = z.infer<typeof esquemaManutencao>

export type Manutencao = {
  id: number
  tipo: string
  descricao: string
  data: string
  km: number | null
  valor: number | null
  fornecedor: string | null
  obs: string | null
}

export function FormManutencao({
  veiculoId,
  manutencao,
  aberto: abertoExterno,
  aoMudar,
}: {
  veiculoId: number
  manutencao?: Manutencao
  aberto?: boolean
  aoMudar?: (v: boolean) => void
}) {
  const [abertoInterno, setAbertoInterno] = useState(false)
  const controlado = aoMudar !== undefined
  const aberto = controlado ? !!abertoExterno : abertoInterno
  const setAberto = controlado ? aoMudar! : setAbertoInterno
  const [pendente, iniciar] = useTransition()
  const form = useForm<DadosManutencao>({
    resolver: zodResolver(esquemaManutencao),
    values: {
      tipo: manutencao?.tipo ?? "",
      descricao: manutencao?.descricao ?? "",
      data: manutencao?.data?.slice(0, 10) ?? hoje(),
      km: manutencao?.km?.toString() ?? "",
      valor: manutencao?.valor != null ? String(manutencao.valor).replace(".", ",") : "",
      fornecedor: manutencao?.fornecedor ?? "",
      obs: manutencao?.obs ?? "",
    },
  })

  const enviar = form.handleSubmit(({ km, valor, ...dados }) =>
    iniciar(async () => {
      const r = await salvarManutencao({
        id: manutencao?.id,
        veiculoId,
        ...dados,
        tipo: dados.tipo as "preventiva" | "corretiva" | "revisao" | "troca_oleo" | "pneus" | "outro",
        km: km.trim() ? Number(km) : null,
        valor: paraNumero(valor),
      })
      if (!avisar(r)) return
      setAberto(false)
      if (!manutencao) form.reset()
    })
  )

  return (
    <Modal
      aberto={aberto}
      aoMudar={setAberto}
      titulo={manutencao ? "Editar manutenção" : "Nova manutenção"}
      gatilho={
        controlado ? undefined : manutencao ? (
          <Button variant="ghost" size="sm" aria-label="Editar manutenção" title="Editar">
            <Pencil />
          </Button>
        ) : (
          <Button size="sm">
            <Plus />
            Nova manutenção
          </Button>
        )
      }
    >
      <form onSubmit={enviar} className="grid gap-4" noValidate>
        <Controller
          control={form.control}
          name="tipo"
          render={({ field }) => (
            <CampoSelect
              rotulo="Tipo"
              valor={field.value}
              aoMudar={field.onChange}
              opcoes={OPCOES_TIPO_MANUTENCAO}
              erro={form.formState.errors.tipo?.message}
            />
          )}
        />
        <Campo
          rotulo="Descrição"
          placeholder="Troca de pastilhas de freio"
          erro={form.formState.errors.descricao?.message}
          {...form.register("descricao")}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo rotulo="Data" type="date" erro={form.formState.errors.data?.message} {...form.register("data")} />
          <Campo rotulo="Km" inputMode="numeric" placeholder="49471" erro={form.formState.errors.km?.message} {...form.register("km")} />
          <Campo rotulo="Valor (R$)" inputMode="decimal" placeholder="450,00" {...form.register("valor")} />
          <Campo rotulo="Fornecedor" placeholder="Oficina do Zé" {...form.register("fornecedor")} />
        </div>
        <CampoAreaTexto rotulo="Observações" rows={2} {...form.register("obs")} />
        <DialogFooter>
          <BotaoSalvar pendente={pendente} />
        </DialogFooter>
      </form>
    </Modal>
  )
}

// ---------------------------------------------------------------------
// Multa
// ---------------------------------------------------------------------

const esquemaMulta = z.object({
  descricao: z.string().trim().min(1, "Descreva a multa."),
  data_infracao: z.string(),
  valor: z.string(),
  pontos: z.string().regex(/^\d*$/, "Use só números."),
  situacao: z.string().min(1, "Escolha a situação."),
  vencimento: z.string(),
  motorista_id: z.string(),
  obs: z.string(),
})
type DadosMulta = z.infer<typeof esquemaMulta>

export type Multa = {
  id: number
  descricao: string
  data_infracao: string | null
  valor: number | null
  pontos: number | null
  situacao: string
  vencimento: string | null
  motorista_id: number | null
  obs: string | null
}

export function FormMulta({
  veiculoId,
  motoristas,
  multa,
  aberto: abertoExterno,
  aoMudar,
}: {
  veiculoId: number
  motoristas: Opcao[]
  multa?: Multa
  aberto?: boolean
  aoMudar?: (v: boolean) => void
}) {
  const [abertoInterno, setAbertoInterno] = useState(false)
  const controlado = aoMudar !== undefined
  const aberto = controlado ? !!abertoExterno : abertoInterno
  const setAberto = controlado ? aoMudar! : setAbertoInterno
  const [pendente, iniciar] = useTransition()
  const form = useForm<DadosMulta>({
    resolver: zodResolver(esquemaMulta),
    values: {
      descricao: multa?.descricao ?? "",
      data_infracao: multa?.data_infracao?.slice(0, 10) ?? "",
      valor: multa?.valor != null ? String(multa.valor).replace(".", ",") : "",
      pontos: multa?.pontos?.toString() ?? "",
      situacao: multa?.situacao ?? "pendente",
      vencimento: multa?.vencimento?.slice(0, 10) ?? "",
      motorista_id: multa?.motorista_id?.toString() ?? "",
      obs: multa?.obs ?? "",
    },
  })

  const enviar = form.handleSubmit(({ valor, pontos, motorista_id, ...dados }) =>
    iniciar(async () => {
      const r = await salvarMulta({
        id: multa?.id,
        veiculoId,
        ...dados,
        situacao: dados.situacao as "pendente" | "paga" | "em_recurso" | "cancelada",
        valor: paraNumero(valor),
        pontos: pontos.trim() ? Number(pontos) : null,
        motorista_id: motorista_id ? Number(motorista_id) : null,
      })
      if (!avisar(r)) return
      setAberto(false)
      if (!multa) form.reset()
    })
  )

  return (
    <Modal
      aberto={aberto}
      aoMudar={setAberto}
      titulo={multa ? "Editar multa" : "Nova multa"}
      gatilho={
        controlado ? undefined : multa ? (
          <Button variant="ghost" size="sm" aria-label="Editar multa" title="Editar">
            <Pencil />
          </Button>
        ) : (
          <Button size="sm">
            <Plus />
            Nova multa
          </Button>
        )
      }
    >
      <form onSubmit={enviar} className="grid gap-4" noValidate>
        <Campo
          rotulo="Descrição"
          placeholder="Excesso de velocidade na BR-163"
          erro={form.formState.errors.descricao?.message}
          {...form.register("descricao")}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Controller
            control={form.control}
            name="situacao"
            render={({ field }) => (
              <CampoSelect
                rotulo="Situação"
                valor={field.value}
                aoMudar={field.onChange}
                opcoes={OPCOES_SITUACAO_MULTA}
                erro={form.formState.errors.situacao?.message}
              />
            )}
          />
          <Controller
            control={form.control}
            name="motorista_id"
            render={({ field }) => (
              <CampoSelect
                rotulo="Motorista"
                valor={field.value}
                aoMudar={field.onChange}
                opcoes={motoristas}
                placeholder="—"
              />
            )}
          />
          <Campo rotulo="Data da infração" type="date" {...form.register("data_infracao")} />
          <Campo rotulo="Vencimento" type="date" {...form.register("vencimento")} />
          <Campo rotulo="Valor (R$)" inputMode="decimal" placeholder="195,23" {...form.register("valor")} />
          <Campo rotulo="Pontos" inputMode="numeric" placeholder="5" erro={form.formState.errors.pontos?.message} {...form.register("pontos")} />
        </div>
        <CampoAreaTexto rotulo="Observações" rows={2} {...form.register("obs")} />
        <DialogFooter>
          <BotaoSalvar pendente={pendente} />
        </DialogFooter>
      </form>
    </Modal>
  )
}

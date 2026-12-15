"use client"

import { useState, useTransition } from "react"
import { usePathname, useRouter } from "next/navigation"
import { zodResolver } from "@hookform/resolvers/zod"
import { Pencil, Plus } from "lucide-react"
import { Controller, useForm } from "react-hook-form"
import { z } from "zod"

import { Campo } from "@/components/campo"
import { avisar, BotaoSalvar, CampoSwitch, Modal } from "@/components/formulario"
import { Button } from "@/components/ui/button"
import { DialogFooter } from "@/components/ui/dialog"
import { salvarVeiculo } from "./acoes"

const esquema = z.object({
  placa: z.string().trim().min(1, "Informe a placa."),
  modelo: z.string().trim().min(1, "Informe o modelo."),
  marca: z.string(),
  ano: z.string().regex(/^\d{0,4}$/, "Ano inválido."),
  cor: z.string(),
  renavam: z.string(),
  proprio: z.boolean(),
  ativo: z.boolean(),
})
type Dados = z.infer<typeof esquema>

export type Veiculo = {
  id: number
  placa: string
  modelo: string
  marca: string | null
  ano: number | null
  cor: string | null
  renavam: string | null
  proprio: boolean
  ativo: boolean
}

export function FormVeiculo({ veiculo, rotulo }: { veiculo?: Veiculo; rotulo?: string }) {
  const [aberto, setAberto] = useState(false)
  const [pendente, iniciar] = useTransition()
  const router = useRouter()
  const caminho = usePathname()
  const form = useForm<Dados>({
    resolver: zodResolver(esquema),
    values: {
      placa: veiculo?.placa ?? "",
      modelo: veiculo?.modelo ?? "",
      marca: veiculo?.marca ?? "",
      ano: veiculo?.ano?.toString() ?? "",
      cor: veiculo?.cor ?? "",
      renavam: veiculo?.renavam ?? "",
      proprio: veiculo?.proprio ?? true,
      ativo: veiculo?.ativo ?? true,
    },
  })

  const enviar = form.handleSubmit(({ ano, ...dados }) =>
    iniciar(async () => {
      const r = await salvarVeiculo({ id: veiculo?.id, ...dados, ano: ano.trim() ? Number(ano) : null })
      if (!avisar(r)) return
      setAberto(false)
      if (veiculo) {
        // Placa alterada muda a URL da ficha do veículo
        if (r.dados && r.dados.placa !== veiculo.placa && caminho.startsWith("/app/frota/veiculos/")) router.replace(`/app/frota/veiculos/${r.dados.placa}`)
        return
      }
      form.reset()
      // Veículo próprio novo: segue direto para o trâmite inicial
      if (r.dados?.proprio) router.push(`/app/frota/vistorias/nova?tipo=inicial&veiculo=${encodeURIComponent(r.dados.placa)}`)
    })
  )

  return (
    <Modal
      aberto={aberto}
      aoMudar={setAberto}
      titulo={veiculo ? "Editar veículo" : "Novo veículo"}
      gatilho={
        veiculo ? (
          <Button variant={rotulo ? "outline" : "ghost"} size="sm" aria-label={`Editar ${veiculo.placa}`}>
            <Pencil />
            {rotulo ?? "Editar"}
          </Button>
        ) : (
          <Button>
            <Plus />
            Novo veículo
          </Button>
        )
      }
    >
      <form onSubmit={enviar} className="grid gap-4" noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo rotulo="Placa" placeholder="ABC1D23" erro={form.formState.errors.placa?.message} {...form.register("placa")} />
          <Campo rotulo="Modelo" placeholder="Fiat Strada" erro={form.formState.errors.modelo?.message} {...form.register("modelo")} />
          <Campo rotulo="Marca" placeholder="Fiat" {...form.register("marca")} />
          <Campo rotulo="Ano" inputMode="numeric" placeholder="2024" erro={form.formState.errors.ano?.message} {...form.register("ano")} />
          <Campo rotulo="Cor" placeholder="Branco" {...form.register("cor")} />
          <Campo rotulo="Renavam" inputMode="numeric" {...form.register("renavam")} />
        </div>
        <Controller
          control={form.control}
          name="proprio"
          render={({ field }) => (
            <CampoSwitch rotulo="Veículo próprio" valor={field.value} aoMudar={field.onChange} />
          )}
        />
        <Controller
          control={form.control}
          name="ativo"
          render={({ field }) => <CampoSwitch rotulo="Ativo" valor={field.value} aoMudar={field.onChange} />}
        />
        <DialogFooter>
          <BotaoSalvar pendente={pendente} />
        </DialogFooter>
      </form>
    </Modal>
  )
}

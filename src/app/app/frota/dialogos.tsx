"use client"

import { useState, useTransition } from "react"
import { usePathname, useRouter } from "next/navigation"
import { zodResolver } from "@hookform/resolvers/zod"
import { Pencil, Plus } from "lucide-react"
import { Controller, useForm } from "react-hook-form"
import { z } from "zod"

import { SeletorAnexos, useAnexos } from "@/components/chamados/anexos-upload"
import { Campo } from "@/components/campo"
import { avisar, BotaoSalvar, CampoAreaTexto, CampoSelect, CampoSwitch, Modal } from "@/components/formulario"
import { Button } from "@/components/ui/button"
import { DialogFooter } from "@/components/ui/dialog"
import { BUCKET_FROTA, OPCOES_STATUS_VEICULO, OPCOES_TIPO_VEICULO } from "@/lib/frota"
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
  tipo: z.string(),
  chassi: z.string(),
  km_atual: z.string().regex(/^\d*$/, "Use só números."),
  valor_custo: z.string(),
  rastreador_url: z.string(),
  observacoes: z.string(),
  status: z.string(),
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
  tipo: string | null
  chassi: string | null
  km_atual: number | null
  valor_custo: number | null
  rastreador_url: string | null
  observacoes: string | null
  status: string
  foto_caminho: string | null
}

export function FormVeiculo({
  veiculo,
  rotulo,
  empresaId,
  aberto: abertoExterno,
  aoMudar,
}: {
  veiculo?: Veiculo
  rotulo?: string
  empresaId: number
  aberto?: boolean
  aoMudar?: (v: boolean) => void
}) {
  const [abertoInterno, setAbertoInterno] = useState(false)
  const controlado = aoMudar !== undefined
  const aberto = controlado ? !!abertoExterno : abertoInterno
  const setAberto = controlado ? aoMudar! : setAbertoInterno
  const [pendente, iniciar] = useTransition()
  const foto = useAnexos(empresaId, BUCKET_FROTA)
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
      tipo: veiculo?.tipo ?? "",
      chassi: veiculo?.chassi ?? "",
      km_atual: veiculo?.km_atual?.toString() ?? "",
      valor_custo: veiculo?.valor_custo != null ? String(veiculo.valor_custo).replace(".", ",") : "",
      rastreador_url: veiculo?.rastreador_url ?? "",
      observacoes: veiculo?.observacoes ?? "",
      status: veiculo?.status ?? "disponivel",
    },
  })

  const enviar = form.handleSubmit(({ ano, km_atual, valor_custo, tipo, status, ...dados }) =>
    iniciar(async () => {
      const r = await salvarVeiculo({
        id: veiculo?.id,
        ...dados,
        status: status as "disponivel" | "em_uso" | "aguardando_conferencia" | "manutencao" | "sinistro" | "inativo",
        tipo: tipo ? (tipo as "carro" | "moto" | "outro") : null,
        ano: ano.trim() ? Number(ano) : null,
        km_atual: km_atual.trim() ? Number(km_atual) : null,
        valor_custo: valor_custo.trim() ? Number(valor_custo.replace(/\./g, "").replace(",", ".")) : null,
        foto_caminho: foto.anexos[0]?.caminho ?? veiculo?.foto_caminho ?? null,
      })
      if (!avisar(r)) return
      foto.limpar()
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
      className="[scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      titulo={veiculo ? "Editar veículo" : "Novo veículo"}
      gatilho={
        controlado ? undefined : veiculo ? (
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
          <Campo rotulo="Chassi" {...form.register("chassi")} />
          <Controller
            control={form.control}
            name="tipo"
            render={({ field }) => (
              <CampoSelect rotulo="Tipo" valor={field.value} aoMudar={field.onChange} opcoes={OPCOES_TIPO_VEICULO} placeholder="—" />
            )}
          />
          <Campo rotulo="Km atual" inputMode="numeric" placeholder="49471" erro={form.formState.errors.km_atual?.message} {...form.register("km_atual")} />
          <Campo rotulo="Valor (R$)" inputMode="decimal" placeholder="35000" {...form.register("valor_custo")} />
          <Controller
            control={form.control}
            name="status"
            render={({ field }) => (
              <CampoSelect
                rotulo="Status"
                valor={field.value}
                aoMudar={field.onChange}
                opcoes={OPCOES_STATUS_VEICULO}
                ajuda="Em uso e aguardando conferência são definidos pelas vistorias."
              />
            )}
          />
          <Campo rotulo="Link do rastreador" placeholder="https://" {...form.register("rastreador_url")} />
        </div>
        <CampoAreaTexto rotulo="Observações" rows={3} {...form.register("observacoes")} />
        <div className="grid gap-1.5">
          <SeletorAnexos controle={foto} rotulo="Foto do veículo" aceitar="image/*" />
          {veiculo?.foto_caminho && !foto.anexos.length && (
            <p className="text-xs text-muted-foreground">Já existe uma foto cadastrada. Enviar uma nova substitui a atual.</p>
          )}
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
          <BotaoSalvar pendente={pendente} disabled={pendente || foto.enviando} />
        </DialogFooter>
      </form>
    </Modal>
  )
}

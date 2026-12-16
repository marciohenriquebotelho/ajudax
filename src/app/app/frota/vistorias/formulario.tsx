"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Controller, useForm } from "react-hook-form"
import { X } from "lucide-react"
import { toast } from "sonner"

import { SeletorAnexos, useAnexos, type AnexoEnviado } from "@/components/chamados/anexos-upload"
import { Campo } from "@/components/campo"
import { avisar, BotaoSalvar, CampoAreaTexto, CampoSelect } from "@/components/formulario"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { BUCKET_FROTA, OPCOES_SIM_NAO, type ItemChecklist, type SimNao, type SituacaoItem, type TipoVistoria } from "@/lib/frota"
import { cn } from "@/lib/utils"
import { salvarVistoria } from "../acoes"

export type ValoresVistoria = {
  veiculoId: string
  motoristaId: string
  ocupacao: string
  retiradaEm: string
  municipio: string
  odometroInicial: string
  documentoRegular: SimNao
  chamadoNumero: string
  obsRetirada: string
  gestorId: string
  analiseEm: string
  devolvidoEm: string
  situacaoCondizente: SimNao
  odometroFinal: string
  aptoProxima: SimNao
  combustivelAdequado: SimNao
  obsEntrega: string
  avaliacoes: Record<string, { situacao: SituacaoItem | ""; observacao: string }>
}

type Opcao = { valor: string; rotulo: string }
type FotoExistente = { id: number; nome: string; url: string | null }

const paraNumero = (v: string) => {
  const limpo = v.replace(/\D/g, "")
  return limpo ? Number(limpo) : null
}

export function FormVistoria({
  tipo,
  vistoriaId,
  empresaId,
  veiculos,
  usuarios,
  itens,
  valores,
  fotos = [],
  chamadoOculto,
  voltarPara,
}: {
  tipo: TipoVistoria
  vistoriaId?: number
  empresaId: number
  veiculos: Opcao[]
  usuarios: Opcao[]
  itens: ItemChecklist[]
  valores: ValoresVistoria
  fotos?: FotoExistente[]
  chamadoOculto?: boolean
  voltarPara: string
}) {
  const router = useRouter()
  const [pendente, iniciar] = React.useTransition()
  const [removidas, setRemovidas] = React.useState<number[]>([])
  const anexos = useAnexos(empresaId, BUCKET_FROTA)
  // Fotos enviadas por item do checklist (quando "Alterado").
  const fotosItemRef = React.useRef<Map<string, AnexoEnviado[]>>(new Map())
  const registrarFotosItem = React.useCallback((codigo: string, lista: AnexoEnviado[]) => {
    fotosItemRef.current.set(codigo, lista)
  }, [])
  const form = useForm<ValoresVistoria>({ defaultValues: valores })
  const viagem = tipo === "viagem"
  const avaliacoes = form.watch("avaliacoes")

  const enviar = form.handleSubmit((v) => {
    const pendentes = itens.filter((i) => !v.avaliacoes[i.codigo]?.situacao)
    if (pendentes.length) {
      toast.error(`Avalie todos os itens do checklist (faltam ${pendentes.length}).`)
      return
    }
    // Fotos dos itens marcados como "Alterado", amarradas ao item.
    const fotosItens = itens
      .filter((i) => v.avaliacoes[i.codigo]?.situacao === "alterado")
      .flatMap((i) => (fotosItemRef.current.get(i.codigo) ?? []).map((a) => ({ ...a, item: i.codigo })))
    iniciar(async () => {
      const r = await salvarVistoria({
        id: vistoriaId,
        tipo,
        veiculoId: Number(v.veiculoId) || 0,
        motoristaId: Number(v.motoristaId) || null,
        ocupacao: v.ocupacao,
        retiradaEm: v.retiradaEm,
        municipio: v.municipio,
        odometroInicial: paraNumero(v.odometroInicial),
        documentoRegular: v.documentoRegular,
        chamadoNumero: v.chamadoNumero,
        chamadoOculto,
        obsRetirada: v.obsRetirada,
        gestorId: Number(v.gestorId) || null,
        analiseEm: v.analiseEm,
        devolvidoEm: v.devolvidoEm,
        situacaoCondizente: v.situacaoCondizente,
        odometroFinal: paraNumero(v.odometroFinal),
        aptoProxima: v.aptoProxima,
        combustivelAdequado: v.combustivelAdequado,
        obsEntrega: v.obsEntrega,
        avaliacoes: itens.map((i) => ({
          item: i.codigo,
          situacao: v.avaliacoes[i.codigo].situacao as SituacaoItem,
          observacao: v.avaliacoes[i.codigo].observacao.trim(),
        })),
        novasFotos: [...anexos.anexos, ...fotosItens],
        removerFotos: removidas,
      })
      if (!avisar(r) || !r.dados) return
      anexos.limpar()
      router.push(`/app/frota/vistorias/${r.dados.id}`)
    })
  })

  const selectSimNao = (nome: "documentoRegular" | "situacaoCondizente" | "aptoProxima" | "combustivelAdequado", rotulo: string) => (
    <Controller
      control={form.control}
      name={nome}
      render={({ field }) => <CampoSelect rotulo={rotulo} valor={field.value} aoMudar={field.onChange} opcoes={OPCOES_SIM_NAO} />}
    />
  )

  const selectUsuario = (nome: "motoristaId" | "gestorId", rotulo: string) => (
    <Controller
      control={form.control}
      name={nome}
      render={({ field }) => <CampoSelect rotulo={rotulo} valor={field.value} aoMudar={field.onChange} opcoes={usuarios} />}
    />
  )

  const fotosVisiveis = fotos.filter((f) => !removidas.includes(f.id))

  return (
    <form onSubmit={enviar} className="grid gap-4" noValidate>
      <Card className="gap-3">
        <CardHeader>
          <CardTitle className="text-sm tracking-wide uppercase">{viagem ? "Saída" : "Registro"}</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          <Controller
            control={form.control}
            name="veiculoId"
            render={({ field }) => (
              <CampoSelect
                rotulo="Veículo"
                valor={field.value}
                aoMudar={field.onChange}
                opcoes={veiculos}
                desabilitado={!viagem || Boolean(vistoriaId)}
              />
            )}
          />
          {viagem ? (
            <>
              {selectUsuario("motoristaId", "Motorista")}
              <Campo rotulo="Cargo/função" {...form.register("ocupacao")} />
              <Campo rotulo="Retirada" type="datetime-local" {...form.register("retiradaEm")} />
              <Campo rotulo="Município visitado" {...form.register("municipio")} />
              <Campo rotulo="Odômetro inicial (km)" inputMode="numeric" {...form.register("odometroInicial")} />
              {selectSimNao("documentoRegular", "Documento regular")}
              <Campo
                rotulo="Chamado"
                placeholder={chamadoOculto ? "Vinculado (sem acesso)" : "HD-10482"}
                {...form.register("chamadoNumero")}
              />
            </>
          ) : (
            <>
              {selectUsuario("gestorId", "Responsável")}
              <Campo rotulo="Data" type="datetime-local" {...form.register("analiseEm")} />
              <Campo rotulo="Odômetro (km)" inputMode="numeric" {...form.register("odometroInicial")} />
            </>
          )}
          <div className="sm:col-span-2 lg:col-span-3 xl:col-span-4">
            <CampoAreaTexto rotulo="Observações" rows={3} {...form.register("obsRetirada")} />
          </div>
        </CardContent>
      </Card>

      <Card className="gap-3">
        <CardHeader>
          <CardTitle className="text-sm tracking-wide uppercase">Checklist</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="divide-y divide-border/70">
            {itens.map((item) => {
              const atual = avaliacoes[item.codigo] ?? { situacao: "", observacao: "" }
              const marcar = (situacao: SituacaoItem) =>
                form.setValue(`avaliacoes.${item.codigo}.situacao`, situacao, { shouldDirty: true })
              return (
                <li key={item.codigo} className="grid gap-2 py-3 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-semibold">{item.nome}</span>
                    <div role="radiogroup" aria-label={item.nome} className="inline-flex rounded-lg border p-0.5">
                      <BotaoSituacao ativo={atual.situacao === "regular"} tom="regular" aoClicar={() => marcar("regular")}>
                        Regular
                      </BotaoSituacao>
                      <BotaoSituacao ativo={atual.situacao === "alterado"} tom="alterado" aoClicar={() => marcar("alterado")}>
                        Alterado
                      </BotaoSituacao>
                    </div>
                  </div>
                  {atual.situacao === "alterado" && (
                    <div className="grid gap-2">
                      <Input
                        aria-label={`O que está alterado em ${item.nome}`}
                        placeholder="O que está alterado"
                        {...form.register(`avaliacoes.${item.codigo}.observacao`)}
                      />
                      <FotoItemAlterado codigo={item.codigo} empresaId={empresaId} registrar={registrarFotosItem} />
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        </CardContent>
      </Card>

      {viagem && (
        <Card className="gap-3">
          <CardHeader>
            <CardTitle className="text-sm tracking-wide uppercase">Conferência</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {selectUsuario("gestorId", "Gestor")}
            <Campo rotulo="Devolução" type="datetime-local" {...form.register("devolvidoEm")} />
            <Campo rotulo="Análise" type="datetime-local" {...form.register("analiseEm")} />
            <Campo rotulo="Odômetro final (km)" inputMode="numeric" {...form.register("odometroFinal")} />
            {selectSimNao("situacaoCondizente", "Situação condizente")}
            {selectSimNao("aptoProxima", "Apto para próxima viagem")}
            {selectSimNao("combustivelAdequado", "Combustível adequado")}
            <div className="sm:col-span-2 lg:col-span-3 xl:col-span-4">
              <CampoAreaTexto rotulo="Observações de entrega" rows={3} {...form.register("obsEntrega")} />
            </div>
          </CardContent>
        </Card>
      )}

      <Card className="gap-3">
        <CardHeader>
          <CardTitle className="text-sm tracking-wide uppercase">Fotos</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3">
          {fotosVisiveis.length > 0 && (
            <ul className="flex flex-wrap gap-3">
              {fotosVisiveis.map((f) => (
                <li key={f.id} className="relative">
                  {f.url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={f.url} alt={f.nome} className="size-24 rounded-lg border object-cover" />
                  ) : (
                    <div className="flex size-24 items-center justify-center rounded-lg border p-2 text-center text-xs break-all">
                      {f.nome}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => setRemovidas((l) => [...l, f.id])}
                    aria-label={`Remover ${f.nome}`}
                    className="absolute -top-2 -right-2 rounded-full border bg-background p-1 shadow-sm hover:bg-destructive/10 hover:text-destructive"
                  >
                    <X className="size-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <SeletorAnexos controle={anexos} rotulo="Adicionar fotos" aceitar="image/*" />
        </CardContent>
      </Card>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" asChild>
          <Link href={voltarPara}>Cancelar</Link>
        </Button>
        <BotaoSalvar pendente={pendente} disabled={pendente || anexos.enviando}>
          {vistoriaId ? "Salvar alterações" : viagem ? "Registrar vistoria" : "Registrar trâmite inicial"}
        </BotaoSalvar>
      </div>
    </form>
  )
}

/** Upload de foto amarrado a um item do checklist marcado como "Alterado". */
function FotoItemAlterado({
  codigo,
  empresaId,
  registrar,
}: {
  codigo: string
  empresaId: number
  registrar: (codigo: string, lista: AnexoEnviado[]) => void
}) {
  const ctrl = useAnexos(empresaId, BUCKET_FROTA)
  const chave = ctrl.anexos.map((a) => a.caminho).join("|")
  React.useEffect(() => {
    registrar(codigo, ctrl.anexos)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave])
  return <SeletorAnexos controle={ctrl} rotulo="Foto do item alterado" aceitar="image/*" />
}

function BotaoSituacao({
  ativo,
  tom,
  aoClicar,
  children,
}: {
  ativo: boolean
  tom: "regular" | "alterado"
  aoClicar: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={ativo}
      onClick={aoClicar}
      className={cn(
        "rounded-md px-3 py-1 text-xs font-semibold text-muted-foreground transition-colors hover:text-foreground",
        ativo && tom === "regular" && "bg-sucesso-suave text-emerald-700 dark:text-emerald-300",
        ativo && tom === "alterado" && "bg-perigo-suave text-red-700 dark:text-red-300"
      )}
    >
      {children}
    </button>
  )
}

"use client"

import * as React from "react"
import type { UseFormRegisterReturn } from "react-hook-form"

import { SeletorAnexos, useAnexos, type AnexoEnviado } from "@/components/chamados/anexos-upload"
import { Input } from "@/components/ui/input"
import { BUCKET_FROTA, type ItemChecklist, type SituacaoItem } from "@/lib/frota"
import { cn } from "@/lib/utils"

type Avaliacao = { situacao: SituacaoItem | ""; observacao: string }

export function ChecklistItens({
  itens,
  avaliacoes,
  empresaId,
  onMarcar,
  registerObs,
  registrarFoto,
}: {
  itens: ItemChecklist[]
  avaliacoes: Record<string, Avaliacao>
  empresaId: number
  onMarcar: (codigo: string, situacao: SituacaoItem) => void
  registerObs: (codigo: string) => UseFormRegisterReturn
  registrarFoto: (codigo: string, lista: AnexoEnviado[]) => void
}) {
  return (
    <ul className="divide-y divide-border/70">
      {itens.map((item) => {
        const atual = avaliacoes[item.codigo] ?? { situacao: "", observacao: "" }
        return (
          <li key={item.codigo} className="grid gap-2 py-3 first:pt-0 last:pb-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-semibold">{item.nome}</span>
              <div role="radiogroup" aria-label={item.nome} className="inline-flex rounded-lg border p-0.5">
                <BotaoSituacao ativo={atual.situacao === "regular"} tom="regular" aoClicar={() => onMarcar(item.codigo, "regular")}>
                  Regular
                </BotaoSituacao>
                <BotaoSituacao ativo={atual.situacao === "alterado"} tom="alterado" aoClicar={() => onMarcar(item.codigo, "alterado")}>
                  Alterado
                </BotaoSituacao>
              </div>
            </div>
            {atual.situacao === "alterado" && (
              <div className="grid gap-2">
                <Input
                  aria-label={`O que está alterado em ${item.nome}`}
                  placeholder="O que está alterado"
                  {...registerObs(item.codigo)}
                />
                <FotoItemAlterado codigo={item.codigo} empresaId={empresaId} registrar={registrarFoto} />
              </div>
            )}
          </li>
        )
      })}
    </ul>
  )
}

/** Upload de foto amarrado a um item marcado como "Alterado". */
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

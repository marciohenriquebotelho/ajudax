"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { Car, MoreVertical, Search } from "lucide-react"

import { type Opcao } from "@/components/formulario"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import {
  formatarKm,
  rotuloStatusVeiculo,
  rotuloTipoVeiculo,
  varianteStatusVeiculo,
} from "@/lib/frota"
import { cn } from "@/lib/utils"
import { FormVeiculo, type Veiculo } from "./dialogos"
import { FormManutencao, FormMulta } from "./registros"

export type VeiculoGrade = Veiculo & {
  foto: string | null
  temInicial: boolean
  viagens: number
}

const FILTROS_TIPO = [
  { valor: "todos", rotulo: "Todos" },
  { valor: "carro", rotulo: "Carros" },
  { valor: "moto", rotulo: "Motos" },
  { valor: "outro", rotulo: "Outros" },
]

const FILTROS_STATUS = [
  { valor: "todos", rotulo: "Todos" },
  { valor: "disponivel", rotulo: "Disponíveis" },
  { valor: "em_uso", rotulo: "Em uso" },
  { valor: "manutencao", rotulo: "Manutenção" },
  { valor: "sinistro", rotulo: "Sinistros" },
  { valor: "inativo", rotulo: "Inativos" },
]

export function GradeVeiculos({
  veiculos,
  motoristas,
  empresaId,
}: {
  veiculos: VeiculoGrade[]
  motoristas: Opcao[]
  empresaId: number
}) {
  const [busca, setBusca] = useState("")
  const [tipo, setTipo] = useState("todos")
  const [status, setStatus] = useState("todos")

  const filtrados = useMemo(() => {
    const termo = busca.trim().toLowerCase()
    return veiculos.filter((v) => {
      if (tipo !== "todos" && v.tipo !== tipo) return false
      if (status !== "todos" && v.status !== status) return false
      if (termo && !`${v.placa} ${v.modelo} ${v.marca ?? ""}`.toLowerCase().includes(termo)) return false
      return true
    })
  }, [veiculos, busca, tipo, status])

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Veículos</h2>
          <p className="text-sm text-muted-foreground">{veiculos.length} veículos na frota</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar placa ou modelo..."
              className="w-full pl-9 sm:w-64"
            />
          </div>
          <FormVeiculo empresaId={empresaId} />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <Filtro titulo="Tipo" opcoes={FILTROS_TIPO} valor={tipo} aoMudar={setTipo} />
        <Filtro titulo="Status" opcoes={FILTROS_STATUS} valor={status} aoMudar={setStatus} />
      </div>

      {filtrados.length ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filtrados.map((v) => (
            <CardVeiculo key={v.id} veiculo={v} motoristas={motoristas} empresaId={empresaId} />
          ))}
        </div>
      ) : (
        <div className="rounded-xl border border-dashed py-16 text-center text-sm text-muted-foreground">
          Nenhum veículo encontrado.
        </div>
      )}
    </div>
  )
}

function Filtro({
  titulo,
  opcoes,
  valor,
  aoMudar,
}: {
  titulo: string
  opcoes: { valor: string; rotulo: string }[]
  valor: string
  aoMudar: (v: string) => void
}) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-sm text-muted-foreground">{titulo}:</span>
      <div className="flex flex-wrap gap-1">
        {opcoes.map((o) => (
          <button
            key={o.valor}
            type="button"
            onClick={() => aoMudar(o.valor)}
            className={cn(
              "rounded-md px-3 py-1 text-sm font-medium transition-colors",
              valor === o.valor
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-muted"
            )}
          >
            {o.rotulo}
          </button>
        ))}
      </div>
    </div>
  )
}

function CardVeiculo({
  veiculo: v,
  motoristas,
  empresaId,
}: {
  veiculo: VeiculoGrade
  motoristas: Opcao[]
  empresaId: number
}) {
  const [abrirEditar, setAbrirEditar] = useState(false)
  const [abrirManut, setAbrirManut] = useState(false)
  const [abrirMulta, setAbrirMulta] = useState(false)
  const detalhe = `/app/frota/veiculos/${encodeURIComponent(v.placa)}`
  const subtitulo = [v.cor, rotuloTipoVeiculo(v.tipo) !== "—" ? rotuloTipoVeiculo(v.tipo) : null]
    .filter(Boolean)
    .join(" · ")

  return (
    <div className="flex flex-col overflow-hidden rounded-xl border bg-card shadow-sm transition-shadow hover:shadow-md">
      <div className="relative flex aspect-[16/10] items-center justify-center bg-muted">
        {v.foto ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={v.foto} alt={v.placa} className="size-full object-cover" />
        ) : (
          <Car className="size-14 text-muted-foreground/40" />
        )}
        <span className="absolute top-2 left-2 rounded-md bg-background/90 px-2 py-0.5 text-xs font-semibold shadow-sm">
          {v.placa}
        </span>
        <span className="absolute top-2 right-2">
          <Badge variant={varianteStatusVeiculo(v.status)}>{rotuloStatusVeiculo(v.status)}</Badge>
        </span>
      </div>

      <div className="flex flex-1 flex-col gap-3 p-4">
        <div>
          <p className="font-semibold">{v.modelo}</p>
          <p className="text-sm text-muted-foreground">{subtitulo || "—"}</p>
        </div>

        <div className="grid grid-cols-2 gap-2 text-center">
          <div className="rounded-lg bg-muted/60 py-2">
            <p className="text-[11px] tracking-wide text-muted-foreground uppercase">Quilometragem</p>
            <p className="text-sm font-semibold">{v.km_atual != null ? formatarKm(v.km_atual) : "—"}</p>
          </div>
          <div className="rounded-lg bg-muted/60 py-2">
            <p className="text-[11px] tracking-wide text-muted-foreground uppercase">Ano/Modelo</p>
            <p className="text-sm font-semibold">{v.ano ?? "—"}</p>
          </div>
        </div>

        <div className="mt-auto flex items-center gap-2">
          <Button asChild className="flex-1">
            <Link href={detalhe}>Detalhes</Link>
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="icon" aria-label="Ações do veículo">
                <MoreVertical />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {v.proprio && v.ativo && (
                <DropdownMenuItem asChild>
                  <Link href={`/app/frota/vistorias/nova?veiculo=${encodeURIComponent(v.placa)}`}>
                    Nova vistoria
                  </Link>
                </DropdownMenuItem>
              )}
              <DropdownMenuItem onSelect={() => setAbrirManut(true)}>Agendar manutenção</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setAbrirMulta(true)}>Registrar multa</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setAbrirEditar(true)}>Editar veículo</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <Link href={detalhe}>Detalhes do veículo</Link>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <FormVeiculo veiculo={v} empresaId={empresaId} aberto={abrirEditar} aoMudar={setAbrirEditar} />
      <FormManutencao veiculoId={v.id} aberto={abrirManut} aoMudar={setAbrirManut} />
      <FormMulta veiculoId={v.id} motoristas={motoristas} aberto={abrirMulta} aoMudar={setAbrirMulta} />
    </div>
  )
}

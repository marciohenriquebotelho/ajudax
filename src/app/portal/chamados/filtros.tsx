"use client"

import { useTransition } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { Loader2 } from "lucide-react"

import { PontoCor } from "@/components/formulario"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { FILTRO_ABERTOS, FILTRO_TODOS } from "./constantes"

export function FiltrosPortal({
  status,
  gerente,
}: {
  status: { id: number; nome: string; cor: string }[]
  gerente: boolean
}) {
  const router = useRouter()
  const caminho = usePathname()
  const params = useSearchParams()
  const [pendente, iniciar] = useTransition()

  function alterar(chave: string, valor: string | null) {
    const novos = new URLSearchParams(params)
    if (valor === null) novos.delete(chave)
    else novos.set(chave, valor)
    iniciar(() => router.replace(`${caminho}?${novos}`, { scroll: false }))
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <Select value={params.get("status") ?? FILTRO_ABERTOS} onValueChange={(v) => alterar("status", v)}>
        <SelectTrigger className="w-full bg-card sm:w-60" aria-label="Filtrar por status">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={FILTRO_ABERTOS}>Em andamento</SelectItem>
          <SelectItem value={FILTRO_TODOS}>Todos os status</SelectItem>
          {status.map((s) => (
            <SelectItem key={s.id} value={String(s.id)}>
              <PontoCor cor={s.cor} />
              {s.nome}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {gerente && (
        <div className="flex items-center gap-2">
          <Switch
            id="so-meus"
            checked={params.get("meus") === "1"}
            onCheckedChange={(v) => alterar("meus", v ? "1" : null)}
          />
          <Label htmlFor="so-meus">Só os que eu abri</Label>
        </div>
      )}
      {pendente && <Loader2 className="size-4 animate-spin text-muted-foreground" aria-label="Carregando" />}
    </div>
  )
}

import { TriangleAlert } from "lucide-react"

import { EstadoVazio } from "@/components/estado-vazio"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"

/** Esqueleto de tabela enquanto os dados carregam. */
export function CarregandoTabela({ linhas = 5, className }: { linhas?: number; className?: string }) {
  return (
    <div className={cn("space-y-2 rounded-xl border border-border/70 bg-card p-4", className)} aria-busy>
      <Skeleton className="h-5 w-1/3" />
      {Array.from({ length: linhas }, (_, i) => (
        <Skeleton key={i} className="h-9 w-full" />
      ))}
    </div>
  )
}

export function ErroCarregar({ oQue, detalhe }: { oQue: string; detalhe?: string }) {
  return (
    <EstadoVazio
      icone={TriangleAlert}
      titulo={`Não foi possível carregar ${oQue}`}
      descricao={detalhe ?? "Recarregue a página. Se persistir, avise o suporte."}
    />
  )
}

/** Moldura padrão das tabelas (rolagem horizontal no celular). */
export function MolduraTabela({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("overflow-x-auto rounded-xl border border-border/70 bg-card", className)}>
      {children}
    </div>
  )
}

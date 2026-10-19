import type { LucideIcon } from "lucide-react"
import { Inbox } from "lucide-react"

import { cn } from "@/lib/utils"

export function EstadoVazio({
  icone: Icone = Inbox,
  titulo,
  descricao,
  children,
  className,
}: {
  icone?: LucideIcon
  titulo: string
  descricao?: string
  children?: React.ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-card/60 px-6 py-12 text-center",
        className
      )}
    >
      <div className="flex size-11 items-center justify-center rounded-full bg-secondary text-primary">
        <Icone className="size-5" />
      </div>
      <p className="font-semibold">{titulo}</p>
      {descricao && <p className="max-w-md text-sm text-muted-foreground">{descricao}</p>}
      {children && <div className="mt-2">{children}</div>}
    </div>
  )
}

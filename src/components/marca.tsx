import { cn } from "@/lib/utils"

/** Marca Ajudax: quadrado primário com "A" + nome + selo HELPDESK. */
export function Marca({
  subtitulo,
  compacta = false,
  className,
}: {
  subtitulo?: string
  compacta?: boolean
  className?: string
}) {
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary text-lg font-extrabold text-primary-foreground shadow-sm">
        A
      </div>
      {!compacta && (
        <div className="min-w-0 leading-tight">
          <div className="flex items-center gap-1.5">
            <span className="text-base font-extrabold tracking-tight">Ajudax</span>
            <span className="rounded bg-secondary px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-secondary-foreground">
              HELPDESK
            </span>
          </div>
          {subtitulo && (
            <p className="truncate text-xs text-muted-foreground">{subtitulo}</p>
          )}
        </div>
      )}
    </div>
  )
}

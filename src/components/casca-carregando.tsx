import { Skeleton } from "@/components/ui/skeleton"

/** Esqueleto exibido enquanto a sessão da área é verificada. */
export function CascaCarregando({ comBarraLateral = true }: { comBarraLateral?: boolean }) {
  return (
    <div className="flex min-h-screen">
      {comBarraLateral && (
        <div className="hidden w-64 shrink-0 flex-col gap-3 border-r bg-sidebar p-5 lg:flex">
          <Skeleton className="h-9 w-40" />
          <div className="mt-6 space-y-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-9 w-full" />
            ))}
          </div>
        </div>
      )}
      <div className="flex-1 space-y-4 p-6">
        <Skeleton className="h-16 w-full rounded-xl" />
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-72 w-full rounded-xl" />
      </div>
    </div>
  )
}

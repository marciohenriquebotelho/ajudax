import { Suspense } from "react"

import { CascaCarregando } from "@/components/casca-carregando"
import { Marca } from "@/components/marca"
import { MenuUsuario } from "@/components/menu-usuario"
import { Badge } from "@/components/ui/badge"
import { exigirSessao } from "@/lib/sessao"

/** Administração da plataforma (super admin). Não vê chamados. */
export default function LayoutPlataforma({ children }: LayoutProps<"/plataforma">) {
  return (
    <Suspense fallback={<CascaCarregando comBarraLateral={false} />}>
      <AreaPlataforma>{children}</AreaPlataforma>
    </Suspense>
  )
}

async function AreaPlataforma({ children }: { children: React.ReactNode }) {
  const sessao = await exigirSessao("super_admin")
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b bg-card/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <Marca />
            <Badge variant="terciaria">Plataforma</Badge>
          </div>
          <MenuUsuario nome={sessao.nome} funcao="Administrador da plataforma" detalhe={sessao.email} />
        </div>
      </header>
      <main className="mx-auto max-w-6xl space-y-5 px-4 py-6">{children}</main>
    </div>
  )
}

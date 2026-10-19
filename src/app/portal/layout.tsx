import { Suspense } from "react"
import Link from "next/link"

import { CascaCarregando } from "@/components/casca-carregando"
import { Marca } from "@/components/marca"
import { MenuUsuario } from "@/components/menu-usuario"
import { exigirSessao } from "@/lib/sessao"

/** Portal do solicitante (mobile-first). */
export default function LayoutPortal({ children }: LayoutProps<"/portal">) {
  return (
    <Suspense fallback={<CascaCarregando comBarraLateral={false} />}>
      <AreaPortal>{children}</AreaPortal>
    </Suspense>
  )
}

async function AreaPortal({ children }: { children: React.ReactNode }) {
  const sessao = await exigirSessao("solicitante")
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b bg-card/95 backdrop-blur">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3">
          <Link href="/portal/chamados" aria-label="Meus chamados">
            <Marca subtitulo={`${sessao.empresaNome} · ${sessao.clienteNome}`} />
          </Link>
          <MenuUsuario
            nome={sessao.nome}
            funcao={sessao.gerente ? "Gerente" : "Solicitante"}
            detalhe={sessao.email}
          />
        </div>
      </header>
      <main className="mx-auto max-w-4xl space-y-5 px-4 py-6">{children}</main>
    </div>
  )
}

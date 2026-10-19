"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"

import { Marca } from "@/components/marca"
import type { Perfil } from "@/lib/dominios"
import { cn } from "@/lib/utils"
import { itemAtivo, itensDoPerfil } from "./navegacao"

export type DadosUsuario = {
  nome: string
  email: string
  perfil: Perfil
  empresaNome: string
  disponivel: boolean
}

export function BarraLateral({ usuario }: { usuario: DadosUsuario }) {
  const caminho = usePathname()
  const itens = itensDoPerfil(usuario.perfil)
  const ativo = itemAtivo(itens, caminho)

  return (
    <div className="hidden w-64 shrink-0 border-r border-sidebar-border bg-sidebar lg:block">
      <aside className="sticky top-0 flex h-screen flex-col">
        <div className="px-5 pt-5 pb-6">
          <Marca subtitulo={usuario.empresaNome} />
        </div>
        <nav className="flex-1 space-y-1 px-3" aria-label="Navegação principal">
          {itens.map(({ href, rotulo, icone: Icone }) => {
            const selecionado = href === ativo
            return (
              <Link
                key={href}
                href={href}
                aria-current={selecionado ? "page" : undefined}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold text-sidebar-foreground transition-colors hover:bg-muted",
                  selecionado &&
                    "bg-sidebar-accent text-sidebar-accent-foreground ring-1 ring-primary/15 hover:bg-sidebar-accent"
                )}
              >
                <Icone className="size-4.5" />
                <span className="flex-1">{rotulo}</span>
                {selecionado && <span className="size-1.5 rounded-full bg-primary" />}
              </Link>
            )
          })}
        </nav>
      </aside>
    </div>
  )
}

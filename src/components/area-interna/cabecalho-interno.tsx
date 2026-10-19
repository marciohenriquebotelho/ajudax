"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { Menu } from "lucide-react"

import { Marca } from "@/components/marca"
import { MenuUsuario } from "@/components/menu-usuario"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import type { DadosUsuario } from "./barra-lateral"
import { itemAtivo, itensDoPerfil, ROTULO_PERFIL } from "./navegacao"
import { SeletorPresenca } from "./seletor-presenca"

/**
 * Barra superior da área interna, no mesmo padrão da plataforma: presença e
 * menu do usuário à direita. Abaixo de lg a barra lateral some, e a
 * navegação passa para o botão ☰ à esquerda.
 */
export function CabecalhoInterno({ usuario }: { usuario: DadosUsuario }) {
  const caminho = usePathname()
  const itens = itensDoPerfil(usuario.perfil)
  const ativo = itemAtivo(itens, caminho)

  return (
    <header className="sticky top-0 z-30 flex items-center gap-3 border-b bg-card/95 px-4 py-2.5 backdrop-blur md:px-6">
      <div className="flex items-center gap-2 lg:hidden">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="icon" aria-label="Abrir navegação">
              <Menu />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-56">
            {itens.map(({ href, rotulo, icone: Icone }) => (
              <DropdownMenuItem key={href} asChild className={href === ativo ? "bg-muted font-semibold" : ""}>
                <Link href={href}>
                  <Icone /> {rotulo}
                </Link>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
        <Marca compacta />
      </div>
      <div className="ml-auto flex items-center gap-2 sm:gap-3">
        <SeletorPresenca inicial={usuario.disponivel} className="w-48 sm:w-56" />
        <MenuUsuario
          nome={usuario.nome}
          funcao={ROTULO_PERFIL[usuario.perfil]}
          detalhe={usuario.email}
        />
      </div>
    </header>
  )
}

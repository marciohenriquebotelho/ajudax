"use client"

import { useState } from "react"
import { ChevronDown, KeyRound, LogOut } from "lucide-react"

import { sair } from "@/app/(auth)/acoes"
import { DialogoAlterarSenha } from "@/components/alterar-senha"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { iniciais } from "@/lib/utils"

/**
 * Menu do usuário no cabeçalho superior (plataforma, portal e área interna).
 * `funcao` aparece no botão, abaixo do nome; `detalhe` só dentro do menu.
 */
export function MenuUsuario({
  nome,
  funcao,
  detalhe,
}: {
  nome: string
  funcao?: string
  detalhe?: string
}) {
  const [alterandoSenha, setAlterandoSenha] = useState(false)

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger className="flex cursor-pointer items-center gap-2 rounded-lg p-1 pr-2 outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/40">
          <Avatar className="size-8">
            <AvatarFallback>{iniciais(nome)}</AvatarFallback>
          </Avatar>
          <span className="hidden max-w-64 min-w-0 text-left leading-tight sm:block" title={nome}>
            <span className="block truncate text-sm font-semibold">{nome}</span>
            {funcao && <span className="block truncate text-xs text-muted-foreground">{funcao}</span>}
          </span>
          <ChevronDown className="size-4 text-muted-foreground" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuLabel>
            <span className="block truncate">{nome}</span>
            {detalhe && (
              <span className="block truncate text-xs font-normal text-muted-foreground">{detalhe}</span>
            )}
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => setAlterandoSenha(true)}>
            <KeyRound /> Alterar senha
          </DropdownMenuItem>
          <form action={sair}>
            <DropdownMenuItem asChild variant="destructive">
              <button type="submit" className="w-full">
                <LogOut /> Sair
              </button>
            </DropdownMenuItem>
          </form>
        </DropdownMenuContent>
      </DropdownMenu>
      <DialogoAlterarSenha aberto={alterandoSenha} onOpenChange={setAlterandoSenha} />
    </>
  )
}

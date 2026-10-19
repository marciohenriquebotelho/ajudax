import type { Metadata } from "next"
import { LogOut } from "lucide-react"

import { Button } from "@/components/ui/button"
import { sair } from "../acoes"
import { FormDefinirSenha } from "../definir-senha/form-definir-senha"

export const metadata: Metadata = { title: "Trocar senha" }

/**
 * Primeiro acesso de quem entrou com a senha padrão. O proxy manda para cá
 * enquanto o usuário tiver a marca `trocar_senha`.
 */
export default function PaginaTrocarSenha() {
  return (
    <div>
      <h1 className="text-2xl font-extrabold tracking-tight">Crie sua senha</h1>
      <p className="mt-1 mb-6 text-sm text-muted-foreground">
        Você entrou com a senha padrão. Para continuar, escolha uma senha só sua.
      </p>
      <FormDefinirSenha modo="trocar" />
      <form action={sair} className="mt-3">
        <Button type="submit" variant="ghost" className="w-full">
          <LogOut />
          Sair
        </Button>
      </form>
    </div>
  )
}

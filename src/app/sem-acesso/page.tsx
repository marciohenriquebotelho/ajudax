import type { Metadata } from "next"
import { LogOut, ShieldOff } from "lucide-react"

import { sair } from "@/app/(auth)/acoes"
import { Marca } from "@/components/marca"
import { Button } from "@/components/ui/button"

export const metadata: Metadata = { title: "Sem acesso" }

export default function SemAcesso() {
  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-md rounded-2xl border bg-card p-8 text-center shadow-sm">
        <Marca className="mb-6 justify-center" />
        <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-full bg-perigo-suave text-perigo">
          <ShieldOff className="size-6" />
        </div>
        <h1 className="text-lg font-extrabold">Seu acesso não está ativo</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Seu usuário pode ter sido desativado, ou a empresa está inativa. Fale com o
          administrador da sua empresa.
        </p>
        <form action={sair} className="mt-6">
          <Button type="submit" variant="outline">
            <LogOut /> Sair
          </Button>
        </form>
      </div>
    </main>
  )
}

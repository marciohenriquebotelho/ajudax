"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"

import { cn } from "@/lib/utils"

const ABAS = [
  { href: "/app/frota", rotulo: "Veículos" },
  { href: "/app/frota/vistorias", rotulo: "Vistorias" },
]

/** Alterna entre a lista de veículos e a de vistorias. */
export function AbasFrota() {
  const caminho = usePathname()
  const ativa = caminho.startsWith("/app/frota/vistorias") ? "/app/frota/vistorias" : "/app/frota"
  return (
    <nav aria-label="Frota" className="inline-flex w-fit items-center rounded-lg bg-muted p-[3px]">
      {ABAS.map((a) => (
        <Link
          key={a.href}
          href={a.href}
          aria-current={a.href === ativa ? "page" : undefined}
          className={cn(
            "rounded-md px-3 py-1.5 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground",
            a.href === ativa && "bg-background text-foreground shadow-sm"
          )}
        >
          {a.rotulo}
        </Link>
      ))}
    </nav>
  )
}

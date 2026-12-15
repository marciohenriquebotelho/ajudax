import {
  BarChart3,
  Building2,
  Car,
  LayoutDashboard,
  Settings,
  Ticket,
  type LucideIcon,
} from "lucide-react"

import type { Perfil } from "@/lib/dominios"

export type ItemNavegacao = {
  href: string
  rotulo: string
  icone: LucideIcon
  perfis: Perfil[]
}

const TODOS: Perfil[] = ["atendente", "supervisor", "administrador"]

export const NAVEGACAO: ItemNavegacao[] = [
  { href: "/app", rotulo: "Painel Operacional", icone: LayoutDashboard, perfis: TODOS },
  { href: "/app/chamados", rotulo: "Chamados", icone: Ticket, perfis: TODOS },
  { href: "/app/frota", rotulo: "Frota", icone: Car, perfis: TODOS },
  { href: "/app/admin/clientes", rotulo: "Clientes", icone: Building2, perfis: ["administrador"] },
  { href: "/app/relatorios", rotulo: "Relatórios", icone: BarChart3, perfis: ["supervisor", "administrador"] },
  { href: "/app/admin", rotulo: "Configurações", icone: Settings, perfis: ["administrador"] },
]

export function itensDoPerfil(perfil: Perfil) {
  return NAVEGACAO.filter((i) => i.perfis.includes(perfil))
}

/** Item ativo: o mais específico que casa com o caminho atual. */
export function itemAtivo(itens: ItemNavegacao[], caminho: string) {
  return itens
    .filter((i) => caminho === i.href || caminho.startsWith(`${i.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href
}

export const ROTULO_PERFIL: Record<Perfil, string> = {
  atendente: "Atendente",
  supervisor: "Supervisor",
  administrador: "Administrador",
}

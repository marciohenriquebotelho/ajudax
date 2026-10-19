import type { Metadata } from "next"
import Link from "next/link"
import {
  Building2,
  CalendarClock,
  Flag,
  Layers,
  ListChecks,
  Package,
  Radio,
  SlidersHorizontal,
  Tags,
  Timer,
  Users,
  type LucideIcon,
} from "lucide-react"

import { CabecalhoPagina } from "@/components/cabecalho-pagina"
import { Card } from "@/components/ui/card"

export const metadata: Metadata = { title: "Configurações" }

type Atalho = { href: string; titulo: string; descricao: string; icone: LucideIcon }

const grupos: { titulo: string; itens: Atalho[] }[] = [
  {
    titulo: "Pessoas e estrutura",
    itens: [
      { href: "/app/admin/clientes", titulo: "Clientes", descricao: "Clientes, solicitantes, produtos contratados e SLA de contrato", icone: Building2 },
      { href: "/app/admin/usuarios", titulo: "Equipe", descricao: "Atendentes, supervisores, administradores e seus setores", icone: Users },
      { href: "/app/admin/setores", titulo: "Setores", descricao: "Departamentos que atendem os chamados", icone: Layers },
      { href: "/app/admin/produtos", titulo: "Produtos", descricao: "Sistemas que a empresa vende", icone: Package },
    ],
  },
  {
    titulo: "Fluxo do chamado",
    itens: [
      { href: "/app/admin/status", titulo: "Status", descricao: "Status da empresa e o comportamento de cada um", icone: ListChecks },
      { href: "/app/admin/prioridades", titulo: "Prioridades", descricao: "Ordem da fila, cores e prioridade padrão", icone: Flag },
      { href: "/app/admin/canais", titulo: "Canais de origem", descricao: "Por onde os chamados chegam", icone: Radio },
      { href: "/app/admin/categorias", titulo: "Categorias", descricao: "Tipos de demanda e setor responsável", icone: Tags },
    ],
  },
  {
    titulo: "Prazos",
    itens: [
      { href: "/app/admin/sla", titulo: "Políticas de SLA", descricao: "Prazos de 1ª resposta e resolução por categoria", icone: Timer },
      { href: "/app/admin/horarios", titulo: "Horário e feriados", descricao: "Expediente usado no cálculo do SLA", icone: CalendarClock },
      { href: "/app/admin/parametros", titulo: "Parâmetros", descricao: "Distribuição, reabertura, avisos e senha padrão", icone: SlidersHorizontal },
    ],
  },
]

export default function Configuracoes() {
  return (
    <>
      <CabecalhoPagina
        titulo="Configurações"
        descricao="Cadastros e regras da sua empresa."
      />
      {grupos.map((grupo) => (
        <section key={grupo.titulo} className="space-y-3">
          <h2 className="text-xs font-bold tracking-wide text-muted-foreground uppercase">
            {grupo.titulo}
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {grupo.itens.map(({ href, titulo, descricao, icone: Icone }) => (
              <Link key={href} href={href} className="group rounded-xl focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none">
                <Card className="h-full gap-2 px-5 transition-colors group-hover:border-primary/40">
                  <div className="flex size-9 items-center justify-center rounded-lg bg-secondary text-primary">
                    <Icone className="size-4.5" />
                  </div>
                  <p className="font-bold">{titulo}</p>
                  <p className="text-sm text-muted-foreground">{descricao}</p>
                </Card>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </>
  )
}

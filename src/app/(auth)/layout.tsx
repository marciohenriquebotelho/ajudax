import { Clock, ShieldCheck, Workflow } from "lucide-react"

import { Marca } from "@/components/marca"

const destaques = [
  { icone: Workflow, texto: "Distribuição automática por setor" },
  { icone: Clock, texto: "SLA em horário comercial, com pausas" },
  { icone: ShieldCheck, texto: "Cada empresa isolada no banco" },
]

export default function LayoutAutenticacao({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-primary p-10 text-primary-foreground lg:flex lg:flex-col lg:justify-between">
        <div className="pointer-events-none absolute -top-24 -right-24 size-96 rounded-full bg-white/10" />
        <div className="pointer-events-none absolute -bottom-32 -left-20 size-80 rounded-full bg-terciaria/30" />
        <div className="relative flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-lg bg-white text-xl font-extrabold text-primary">
            A
          </div>
          <span className="text-xl font-extrabold">Ajudax</span>
        </div>
        <div className="relative max-w-md">
          <h2 className="text-3xl leading-tight font-extrabold">
            Atendimento organizado, prazos sob controle.
          </h2>
          <ul className="mt-8 space-y-4">
            {destaques.map(({ icone: Icone, texto }) => (
              <li key={texto} className="flex items-center gap-3 text-primary-foreground/90">
                <span className="flex size-9 items-center justify-center rounded-lg bg-white/15">
                  <Icone className="size-4" />
                </span>
                {texto}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-sm text-primary-foreground/70">Ajudax · Central de atendimento</p>
      </aside>

      <main className="flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-sm">
          <Marca className="mb-8 lg:hidden" />
          {children}
        </div>
      </main>
    </div>
  )
}

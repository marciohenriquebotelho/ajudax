import { Suspense } from "react"

import { BarraLateral } from "@/components/area-interna/barra-lateral"
import { CabecalhoInterno } from "@/components/area-interna/cabecalho-interno"
import { FaixaSuporte } from "@/components/area-interna/faixa-suporte"
import { CascaCarregando } from "@/components/casca-carregando"
import { lerAcessoSuporte } from "@/lib/acesso-suporte"
import { exigirSessao } from "@/lib/sessao"
import { criarClienteServidor } from "@/lib/supabase/server"

/** Área interna (atendente, supervisor, administrador). */
export default function LayoutInterno({ children }: LayoutProps<"/app">) {
  return (
    <Suspense fallback={<CascaCarregando />}>
      <AreaInterna>{children}</AreaInterna>
    </Suspense>
  )
}

async function AreaInterna({ children }: { children: React.ReactNode }) {
  const sessao = await exigirSessao("interno")
  const usuario = {
    nome: sessao.nome,
    email: sessao.email,
    perfil: sessao.perfil,
    empresaNome: sessao.empresaNome,
    disponivel: sessao.disponivel,
  }
  // Super admin acessando a empresa pela plataforma
  const { data: claims } = await (await criarClienteServidor()).auth.getClaims()
  const suporte = await lerAcessoSuporte(claims?.claims?.sub)

  return (
    <div className="flex min-h-screen">
      <BarraLateral usuario={usuario} />
      <div className="flex min-w-0 flex-1 flex-col">
        {suporte && <FaixaSuporte acesso={suporte} nomeUsuario={sessao.nome} />}
        <CabecalhoInterno usuario={usuario} />
        <main className="flex-1 space-y-5 p-4 md:p-6">{children}</main>
      </div>
    </div>
  )
}

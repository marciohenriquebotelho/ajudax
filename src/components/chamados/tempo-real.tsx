"use client"

import { useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { Radio } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { criarClienteNavegador } from "@/lib/supabase/client"

/**
 * Escuta mudanças em atendimento.chamados (o RLS filtra o que chega) e
 * re-renderiza os blocos do servidor. Agrupa rajadas de eventos.
 */
export function AtualizacaoTempoReal() {
  const router = useRouter()
  const [conectado, setConectado] = useState(false)
  const temporizador = useRef<ReturnType<typeof setTimeout>>(undefined)

  useEffect(() => {
    const supabase = criarClienteNavegador()
    let ativo = true
    let canal: ReturnType<typeof supabase.channel> | null = null

    async function iniciar() {
      // O Realtime precisa do token do usuário para aplicar o RLS
      const { data } = await supabase.auth.getSession()
      if (!ativo) return
      if (data.session) await supabase.realtime.setAuth(data.session.access_token)

      canal = supabase
        .channel("painel-chamados")
        .on("postgres_changes", { event: "*", schema: "atendimento", table: "chamados" }, () => {
          clearTimeout(temporizador.current)
          temporizador.current = setTimeout(() => router.refresh(), 700)
        })
        .subscribe((status) => setConectado(status === "SUBSCRIBED"))
    }
    iniciar()

    // Garante números frescos (situação de SLA muda com o tempo, sem evento)
    const periodico = setInterval(() => router.refresh(), 2 * 60 * 1000)

    return () => {
      ativo = false
      clearTimeout(temporizador.current)
      clearInterval(periodico)
      if (canal) supabase.removeChannel(canal)
    }
  }, [router])

  return (
    <Badge variant={conectado ? "sucesso" : "neutra"} title={conectado ? "Atualizando em tempo real" : "Conectando…"}>
      <Radio className={conectado ? "animate-pulse" : undefined} />
      {conectado ? "Ao vivo" : "Conectando"}
    </Badge>
  )
}

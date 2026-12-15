"use client"

import { useState } from "react"
import Image from "next/image"

import { padronizarChamadoIA } from "@/app/app/chamados/iajudax"
import { Button } from "@/components/ui/button"

// Botão do IAjudax: lê a descrição crua do chamado, manda para o Gemini
// padronizar e devolve o texto pronto para o analista revisar.
export function BotaoIAjudax({
  obterTexto,
  aoPadronizar,
}: {
  obterTexto: () => string
  aoPadronizar: (texto: string) => void
}) {
  const [pendente, setPendente] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  async function executar() {
    const texto = obterTexto()
    if (!texto.trim()) {
      setErro("Escreva a descrição antes de usar o IAjudax.")
      return
    }
    setErro(null)
    setPendente(true)
    const resultado = await padronizarChamadoIA(texto)
    setPendente(false)
    if ("erro" in resultado) {
      setErro(resultado.erro)
      return
    }
    aoPadronizar(resultado.ok)
  }

  return (
    <div className="space-y-1">
      <Button type="button" variant="outline" size="sm" onClick={executar} disabled={pendente}>
        <Image src="/iajudax.png" alt="" width={26} height={26} className="shrink-0" />
        {pendente ? "Padronizando…" : "Padronizar com IAjudax"}
      </Button>
      {erro && <p className="text-xs text-destructive">{erro}</p>}
    </div>
  )
}

"use client"

import { useTransition } from "react"
import { useRouter } from "next/navigation"
import { Trash2 } from "lucide-react"

import { avisar, Confirmar } from "@/components/formulario"
import { Button } from "@/components/ui/button"
import { excluirVistoria } from "../acoes"

export function BotaoExcluirVistoria({ id, voltarPara }: { id: number; voltarPara: string }) {
  const [pendente, iniciar] = useTransition()
  const router = useRouter()
  return (
    <Confirmar
      titulo="Excluir esta vistoria?"
      descricao="O checklist e as fotos também serão excluídos."
      aoConfirmar={() =>
        iniciar(async () => {
          if (avisar(await excluirVistoria(id))) router.push(voltarPara)
        })
      }
      gatilho={
        <Button variant="outline" disabled={pendente}>
          <Trash2 />
          Excluir
        </Button>
      }
    />
  )
}

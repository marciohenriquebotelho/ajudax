"use client"

import { Trash2 } from "lucide-react"

import { Confirmar, useAcao } from "@/components/formulario"
import { Button } from "@/components/ui/button"
import type { ResultadoAcao } from "@/lib/acoes"

/**
 * Excluir um cadastro, com confirmação. Quem decide se pode é o banco: com
 * vínculos (chamados, usuários, clientes...), a exclusão volta com a
 * mensagem do que está ligado, exibida como toast.
 */
export function BotaoExcluir({
  nome,
  oQue,
  acao,
}: {
  nome: string
  /** "o setor", "a categoria"... */
  oQue: string
  acao: () => Promise<ResultadoAcao>
}) {
  const { pendente, executar } = useAcao()
  return (
    <Confirmar
      titulo={`Excluir ${oQue} "${nome}"?`}
      descricao="Só é possível excluir o que não tem vínculos (chamados e outros cadastros). Se estiver em uso, desative em vez de excluir."
      aoConfirmar={() => executar(acao)}
      gatilho={
        <Button variant="ghost" size="sm" disabled={pendente} aria-label={`Excluir ${nome}`} title="Excluir">
          <Trash2 />
        </Button>
      }
    />
  )
}

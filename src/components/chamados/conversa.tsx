import { Lock, Paperclip } from "lucide-react"

import { formatarTamanho } from "@/lib/arquivos"
import { EVENTOS_DE_MENSAGEM, LinhaEvento, type EventoChamado, type Nomes } from "@/components/chamados/timeline"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { formatarDataHora } from "@/lib/sla"
import { cn } from "@/lib/utils"

export type AnexoConversa = { id: number; nome_arquivo: string; tamanho_bytes: number; interno: boolean }

export type MensagemConversa = {
  id: number
  autor_nome: string
  /** uuid do Auth (só na área interna, para checar autoria) */
  autor_id?: string | null
  autor_interno: boolean
  interna: boolean
  corpo: string
  criado_em: string
  anexos: AnexoConversa[]
}

function iniciais(nome: string) {
  const partes = nome.trim().split(/\s+/)
  return ((partes[0]?.[0] ?? "") + (partes.length > 1 ? partes[partes.length - 1][0] : "")).toUpperCase()
}

export function ListaAnexos({ anexos }: { anexos: AnexoConversa[] }) {
  if (!anexos.length) return null
  return (
    <ul className="mt-3 flex flex-wrap gap-2">
      {anexos.map((a) => (
        <li key={a.id}>
          <a
            href={`/anexos/${a.id}`}
            target="_blank"
            rel="noopener"
            className="flex max-w-64 items-center gap-1.5 rounded-md border bg-card px-2 py-1 text-xs hover:border-primary/50 hover:text-primary"
          >
            <Paperclip className="size-3.5 shrink-0" />
            <span className="truncate">{a.nome_arquivo}</span>
            <span className="shrink-0 text-muted-foreground">{formatarTamanho(a.tamanho_bytes)}</span>
          </a>
        </li>
      ))}
    </ul>
  )
}

/**
 * Conversa do chamado. `ladoEquipe` define quem fica à direita: na área
 * interna, as mensagens da equipe; no portal, as do solicitante.
 * Notas internas só chegam aqui para a equipe (o RLS filtra).
 */
export function Conversa({
  mensagens,
  fuso,
  ladoEquipe,
  eventos = [],
  nomes,
  numerar = false,
  acaoMensagem,
}: {
  mensagens: MensagemConversa[]
  fuso: string
  ladoEquipe: boolean
  /** Movimentações do histórico, intercaladas por data (só na área interna). */
  eventos?: EventoChamado[]
  nomes?: Nomes
  /** Numera as interações (mensagens e movimentações) em ordem cronológica. */
  numerar?: boolean
  /** Ação extra por mensagem (ex.: converter em nota interna). */
  acaoMensagem?: (m: MensagemConversa) => React.ReactNode
}) {
  type Item = { quando: string; ordem: number } & ({ mensagem: MensagemConversa } | { evento: EventoChamado })
  const itens: Item[] = [
    ...mensagens.map((m) => ({ quando: m.criado_em, ordem: 0, mensagem: m })),
    ...(nomes ? eventos.filter((e) => !EVENTOS_DE_MENSAGEM.has(e.tipo)) : []).map((e) => ({ quando: e.criado_em, ordem: 1, evento: e })),
  ].sort((a, b) => new Date(a.quando).getTime() - new Date(b.quando).getTime() || a.ordem - b.ordem)

  return (
    <ol className="space-y-4">
      {itens.map((item, indice) => {
        const numero = numerar ? indice + 1 : undefined
        if ("evento" in item) {
          return <LinhaEvento key={`e${item.evento.id}`} evento={item.evento} nomes={nomes!} fuso={fuso} numero={numero} />
        }
        const m = item.mensagem
        const direita = m.autor_interno === ladoEquipe
        return (
          <li key={`m${m.id}`} className={cn("flex gap-3", direita && "flex-row-reverse")}>
            <Avatar className="mt-0.5 size-8 shrink-0">
              <AvatarFallback
                className={cn(
                  "text-xs font-bold",
                  m.autor_interno ? "bg-secondary text-secondary-foreground" : "bg-muted text-muted-foreground"
                )}
              >
                {iniciais(m.autor_nome)}
              </AvatarFallback>
            </Avatar>
            <div
              className={cn(
                "max-w-[85%] min-w-0 rounded-xl border px-4 py-3 sm:max-w-[75%]",
                m.interna
                  ? "border-alerta/40 bg-alerta-suave/60"
                  : direita
                    ? "border-primary/20 bg-secondary/60"
                    : "bg-card"
              )}
            >
              <div className="mb-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                {numero && <NumeroInteracao numero={numero} />}
                <span className="font-semibold">{m.autor_nome}</span>
                {m.interna && (
                  <span className="inline-flex items-center gap-1 font-semibold text-amber-700 dark:text-amber-300">
                    <Lock className="size-3" />
                    Nota interna
                  </span>
                )}
                <time className="text-muted-foreground" dateTime={m.criado_em}>
                  {formatarDataHora(m.criado_em, fuso)}
                </time>
                {acaoMensagem && <span className="ml-auto">{acaoMensagem(m)}</span>}
              </div>
              <p className="text-sm break-words whitespace-pre-wrap">{m.corpo}</p>
              <ListaAnexos anexos={m.anexos} />
            </div>
          </li>
        )
      })}
    </ol>
  )
}

/** Número sequencial da interação no chamado (#1 = abertura). */
export function NumeroInteracao({ numero }: { numero: number }) {
  return (
    <span className="rounded bg-muted px-1.5 py-px font-mono text-[10px] font-bold text-muted-foreground tabular-nums" title={`Interação ${numero}`}>
      #{numero}
    </span>
  )
}

import Link from "next/link"

import { PrioridadeBadge, SlaBadge, StatusBadge } from "@/components/chamados/status-badge"
import { MolduraTabela } from "@/components/tabela-estados"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import type { LinhaChamado } from "@/lib/chamados"
import { COLUNAS_PADRAO, ROTULO_COLUNA, type ColunaChamado } from "@/lib/colunas-chamados"
import { formatarDataHora, formatarVencimento } from "@/lib/sla"
import { cn } from "@/lib/utils"

const DESTAQUE_SLA: Record<string, string> = {
  vencido: "border-l-perigo",
  proximo: "border-l-alerta",
}

/** Em telas menores, colunas secundárias somem (o essencial fica na 1ª coluna). */
const VISIBILIDADE: Record<ColunaChamado, string> = {
  status: "",
  sla: "",
  cliente: "hidden md:table-cell",
  prioridade: "hidden lg:table-cell",
  responsavel: "hidden xl:table-cell",
  setor: "hidden md:table-cell",
  produto: "hidden lg:table-cell",
  categoria: "hidden lg:table-cell",
  aberto_em: "hidden md:table-cell",
  atualizado_em: "hidden md:table-cell",
}

function Celula({
  coluna,
  c,
  rotulosSla,
  fuso,
  agora,
  colunas,
}: {
  coluna: ColunaChamado
  colunas: ColunaChamado[]
  c: LinhaChamado
  rotulosSla: Record<string, string>
  fuso: string
  agora: Date
}) {
  switch (coluna) {
    case "cliente":
      return <span className="block max-w-48 truncate">{c.cliente}</span>
    case "status":
      return c.status ? <StatusBadge nome={c.status.nome} cor={c.status.cor} /> : null
    case "prioridade":
      return c.prioridades ? <PrioridadeBadge nome={c.prioridades.nome} cor={c.prioridades.cor} /> : null
    case "sla": {
      const ativo = !["pausado", "encerrado"].includes(c.situacao_sla)
      return (
        <div className="grid gap-1">
          <SlaBadge situacao={c.situacao_sla} rotulo={rotulosSla[c.situacao_sla] ?? c.situacao_sla} />
          {ativo && c.vencimento && (
            <time dateTime={c.vencimento} title={formatarDataHora(c.vencimento, fuso)} className="text-xs text-muted-foreground">
              {formatarVencimento(c.vencimento, agora)}
            </time>
          )}
        </div>
      )
    }
    case "responsavel":
      return (
        <>
          {c.responsavel ?? <span className="text-muted-foreground italic">Sem responsável</span>}
          {!colunas.includes("setor") && <p className="text-xs text-muted-foreground">{c.setor}</p>}
        </>
      )
    case "setor":
      return <>{c.setor}</>
    case "produto":
      return <>{c.produto}</>
    case "categoria":
      return <>{c.categorias?.nome ?? "—"}</>
    case "aberto_em":
      return <span className="whitespace-nowrap">{formatarDataHora(c.aberto_em, fuso)}</span>
    case "atualizado_em":
      return <span className="whitespace-nowrap">{formatarDataHora(c.atualizado_em, fuso)}</span>
  }
}

/** Lista de chamados da área interna, com destaque visual da situação de SLA. */
export function TabelaChamados({
  linhas,
  rotulosSla,
  fuso,
  agora,
  colunas = COLUNAS_PADRAO,
  acao,
}: {
  linhas: LinhaChamado[]
  rotulosSla: Record<string, string>
  fuso: string
  agora: Date
  colunas?: ColunaChamado[]
  /** Conteúdo extra por linha (ex.: botão Assumir na fila). */
  acao?: (linha: LinhaChamado) => React.ReactNode
}) {
  return (
    <MolduraTabela>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Chamado</TableHead>
            {colunas.map((col) => (
              <TableHead key={col} className={VISIBILIDADE[col]}>
                {ROTULO_COLUNA[col]}
              </TableHead>
            ))}
            {acao && (
              <TableHead className="text-right">
                <span className="sr-only">Ações</span>
              </TableHead>
            )}
          </TableRow>
        </TableHeader>
        <TableBody>
          {linhas.map((c) => (
            <TableRow key={c.id} className={cn("relative border-l-4 border-l-transparent", DESTAQUE_SLA[c.situacao_sla])}>
              <TableCell className="max-w-[16rem] sm:max-w-sm">
                <Link
                  href={`/app/chamados/${c.numero}`}
                  className="font-mono text-xs font-bold text-primary after:absolute after:inset-0 hover:underline"
                >
                  {c.numero}
                </Link>
                <p className="truncate font-semibold">{c.assunto}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {c.produto} · {c.categorias?.nome ?? "—"}
                  {colunas.includes("cliente") && <span className="md:hidden"> · {c.cliente}</span>}
                </p>
              </TableCell>
              {colunas.map((col) => (
                <TableCell key={col} className={VISIBILIDADE[col]}>
                  <Celula coluna={col} colunas={colunas} c={c} rotulosSla={rotulosSla} fuso={fuso} agora={agora} />
                </TableCell>
              ))}
              {acao && <TableCell className="relative z-10 text-right">{acao(c)}</TableCell>}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </MolduraTabela>
  )
}

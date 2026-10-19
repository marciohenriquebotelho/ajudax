"use client"

import { useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { Pencil, Plus, Timer, Trash2 } from "lucide-react"
import { Controller, useForm } from "react-hook-form"
import { z } from "zod"

import { Campo } from "@/components/campo"
import {
  BotaoSalvar,
  CampoSelect,
  CampoSwitch,
  Confirmar,
  Modal,
  useAcao,
  type Opcao,
} from "@/components/formulario"
import { Button } from "@/components/ui/button"
import { DialogFooter } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { BASES_TEMPO_SLA } from "@/lib/dominios"
import { formatarDuracao, horasParaMinutos, minutosParaHoras } from "@/lib/sla"
import { excluirPolitica, salvarPolitica, salvarPrazos } from "./acoes"

const esquema = z.object({
  nome: z.string().trim().min(1, "Informe o nome."),
  base_tempo: z.enum(BASES_TEMPO_SLA, { error: "Escolha a base de tempo." }),
  padrao: z.boolean(),
})
type Dados = z.infer<typeof esquema>

export type Politica = { id: number; nome: string; base_tempo: string; padrao: boolean }

export function FormPolitica({ politica, bases }: { politica?: Politica; bases: Opcao[] }) {
  const [aberto, setAberto] = useState(false)
  const { pendente, executar } = useAcao()
  const form = useForm<Dados>({
    resolver: zodResolver(esquema),
    values: {
      nome: politica?.nome ?? "",
      base_tempo: (politica?.base_tempo as Dados["base_tempo"]) ?? "horario_comercial",
      padrao: politica?.padrao ?? false,
    },
  })
  const erros = form.formState.errors

  const enviar = form.handleSubmit((dados) =>
    executar(() => salvarPolitica({ id: politica?.id, ...dados }), () => {
      setAberto(false)
      if (!politica) form.reset()
    })
  )

  return (
    <Modal
      aberto={aberto}
      aoMudar={setAberto}
      titulo={politica ? "Editar política" : "Nova política de SLA"}
      descricao="Uma política agrupa os prazos por categoria. Clientes sem política própria usam a padrão."
      gatilho={
        politica ? (
          <Button variant="ghost" size="sm" aria-label={`Editar ${politica.nome}`}>
            <Pencil />
            Editar
          </Button>
        ) : (
          <Button>
            <Plus />
            Nova política
          </Button>
        )
      }
    >
      <form onSubmit={enviar} className="grid gap-4" noValidate>
        <Campo rotulo="Nome" placeholder="Contrato Ouro" erro={erros.nome?.message} {...form.register("nome")} />
        <Controller
          control={form.control}
          name="base_tempo"
          render={({ field }) => (
            <CampoSelect
              rotulo="Base de tempo"
              valor={field.value}
              aoMudar={field.onChange}
              opcoes={bases}
              erro={erros.base_tempo?.message}
              ajuda={bases.find((b) => b.valor === field.value)?.descricao}
            />
          )}
        />
        <Controller
          control={form.control}
          name="padrao"
          render={({ field }) => (
            <CampoSwitch
              rotulo="Política padrão"
              descricao={
                politica?.padrao
                  ? "Para trocar a padrão, marque outra política como padrão."
                  : "Ao marcar, a política padrão atual deixa de ser."
              }
              valor={field.value}
              aoMudar={field.onChange}
              desabilitado={politica?.padrao}
            />
          )}
        />
        <DialogFooter>
          <BotaoSalvar pendente={pendente} />
        </DialogFooter>
      </form>
    </Modal>
  )
}

export function ExcluirPolitica({ politica }: { politica: Politica }) {
  const { pendente, executar } = useAcao()
  return (
    <Confirmar
      titulo={`Excluir a política "${politica.nome}"?`}
      descricao="Os prazos dela também serão removidos. Clientes vinculados passam a usar a política padrão."
      aoConfirmar={() => executar(() => excluirPolitica(politica.id))}
      gatilho={
        <Button variant="ghost" size="sm" disabled={pendente} aria-label={`Excluir ${politica.nome}`}>
          <Trash2 />
        </Button>
      }
    />
  )
}

type CategoriaPrazo = {
  id: number
  nome: string
  ativo: boolean
  primeira_resposta_min: number | null
  resolucao_min: number | null
  /** Prazo herdado da política padrão (quando esta não define). */
  herdado?: { primeira_resposta_min: number; resolucao_min: number } | null
}

type Linha = { primeira: string; resolucao: string }

function paraTexto(min: number | null) {
  return min == null ? "" : String(minutosParaHoras(min)).replace(".", ",")
}

function paraMinutos(texto: string): number | null | "invalido" {
  const t = texto.trim().replace(",", ".")
  if (!t) return null
  const n = Number(t)
  if (!Number.isFinite(n) || n <= 0) return "invalido"
  return horasParaMinutos(n)
}

export function EditarPrazos({ politica, categorias }: { politica: Politica; categorias: CategoriaPrazo[] }) {
  const [aberto, setAberto] = useState(false)
  const [erro, setErro] = useState<string>()
  const { pendente, executar } = useAcao()
  const inicial = () =>
    Object.fromEntries(
      categorias.map((c) => [c.id, { primeira: paraTexto(c.primeira_resposta_min), resolucao: paraTexto(c.resolucao_min) }])
    ) as Record<number, Linha>
  const [linhas, setLinhas] = useState<Record<number, Linha>>(inicial)

  function alterar(id: number, campo: keyof Linha, valor: string) {
    setLinhas((l) => ({ ...l, [id]: { ...l[id], [campo]: valor } }))
  }

  function salvar(e: React.FormEvent) {
    e.preventDefault()
    const prazos: { categoria_id: number; primeira_resposta_min: number | null; resolucao_min: number | null }[] = []
    for (const c of categorias) {
      const p = paraMinutos(linhas[c.id].primeira)
      const r = paraMinutos(linhas[c.id].resolucao)
      if (p === "invalido" || r === "invalido") {
        setErro(`Prazo inválido em "${c.nome}". Use horas, por exemplo 4 ou 0,5.`)
        return
      }
      prazos.push({ categoria_id: c.id, primeira_resposta_min: p, resolucao_min: r })
    }
    setErro(undefined)
    executar(() => salvarPrazos({ politicaId: politica.id, prazos }), () => setAberto(false))
  }

  return (
    <Modal
      aberto={aberto}
      aoMudar={(a) => {
        setAberto(a)
        if (a) {
          setLinhas(inicial())
          setErro(undefined)
        }
      }}
      titulo={`Prazos — ${politica.nome}`}
      descricao={
        politica.padrao
          ? "Prazos em horas. Toda categoria ativa precisa de prazo na política padrão."
          : "Prazos em horas. Em branco, a categoria usa o prazo da política padrão."
      }
      className="sm:max-w-2xl"
      gatilho={
        <Button variant="outline" size="sm">
          <Timer />
          Prazos
        </Button>
      }
    >
      <form onSubmit={salvar} className="grid gap-4" noValidate>
        {categorias.length === 0 ? (
          <p className="text-sm text-muted-foreground">Cadastre categorias antes de definir prazos.</p>
        ) : (
          <div className="overflow-x-auto rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Categoria</TableHead>
                  <TableHead className="w-32">1ª resposta (h)</TableHead>
                  <TableHead className="w-32">Resolução (h)</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {categorias.map((c) => {
                  const linha = linhas[c.id]
                  const semPrazo = politica.padrao && c.ativo && !linha.primeira && !linha.resolucao
                  return (
                    <TableRow key={c.id}>
                      <TableCell>
                        <p className="font-medium">
                          {c.nome}
                          {!c.ativo && <span className="text-muted-foreground"> (inativa)</span>}
                        </p>
                        {semPrazo && <p className="text-xs text-destructive">Sem prazo: chamados desta categoria não abrem.</p>}
                        {!politica.padrao && c.herdado && !linha.primeira && (
                          <p className="text-xs text-muted-foreground">
                            Padrão: {formatarDuracao(c.herdado.primeira_resposta_min)} /{" "}
                            {formatarDuracao(c.herdado.resolucao_min)}
                          </p>
                        )}
                      </TableCell>
                      <TableCell>
                        <Input
                          inputMode="decimal"
                          aria-label={`1ª resposta de ${c.nome}, em horas`}
                          value={linha.primeira}
                          onChange={(e) => alterar(c.id, "primeira", e.target.value)}
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          inputMode="decimal"
                          aria-label={`Resolução de ${c.nome}, em horas`}
                          value={linha.resolucao}
                          onChange={(e) => alterar(c.id, "resolucao", e.target.value)}
                        />
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
        )}
        {erro && <p className="text-sm font-medium text-destructive">{erro}</p>}
        <DialogFooter>
          <BotaoSalvar pendente={pendente} disabled={pendente || categorias.length === 0}>
            Salvar prazos
          </BotaoSalvar>
        </DialogFooter>
      </form>
    </Modal>
  )
}

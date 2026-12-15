"use client"

import * as React from "react"
import { Loader2, Paperclip, X } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { formatarTamanho, LIMITE_ANEXO_BYTES } from "@/lib/arquivos"
import { criarClienteNavegador } from "@/lib/supabase/client"

/** Formato esperado pelas RPCs em p_anexos. */
export type AnexoEnviado = { caminho: string; nome: string; tamanho: number; tipo: string }

type Item = { chave: string; nome: string; tamanho: number; anexo?: AnexoEnviado }

/** Nome seguro para o caminho no Storage (o nome original vai em "nome"). */
function nomeArquivoSeguro(nome: string) {
  return nome
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .slice(-80)
}

/**
 * UUID v4 que funciona também fora de contexto seguro (http por IP da rede),
 * onde o navegador não oferece crypto.randomUUID.
 */
function gerarId() {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID()
  const b = crypto.getRandomValues(new Uint8Array(16))
  b[6] = (b[6] & 0x0f) | 0x40
  b[8] = (b[8] & 0x3f) | 0x80
  const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("")
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}

/**
 * Envia arquivos para um bucket privado (padrão `anexos`) em
 * {empresa_id}/{auth.uid()}/{uuid}-{nome} assim que são escolhidos.
 */
export function useAnexos(empresaId: number, bucket = "anexos") {
  const [itens, setItens] = React.useState<Item[]>([])

  const enviarArquivo = React.useCallback(
    async (supabase: ReturnType<typeof criarClienteNavegador>, userId: string, arquivo: File) => {
      if (arquivo.size > LIMITE_ANEXO_BYTES) {
        toast.error(`"${arquivo.name}" tem mais de 10 MB.`)
        return
      }
      if (arquivo.size === 0) {
        toast.error(`"${arquivo.name}" está vazio.`)
        return
      }
      const chave = gerarId()
      setItens((l) => [...l, { chave, nome: arquivo.name, tamanho: arquivo.size }])
      try {
        const caminho = `${empresaId}/${userId}/${chave}-${nomeArquivoSeguro(arquivo.name)}`
        const { error } = await supabase.storage
          .from(bucket)
          .upload(caminho, arquivo, { contentType: arquivo.type || undefined, upsert: false })
        if (error) throw error
        const anexo = { caminho, nome: arquivo.name, tamanho: arquivo.size, tipo: arquivo.type || "application/octet-stream" }
        setItens((l) => l.map((i) => (i.chave === chave ? { ...i, anexo } : i)))
      } catch (e) {
        console.error("[anexos] falha no upload", e)
        toast.error(`Não foi possível enviar "${arquivo.name}": ${(e as Error)?.message || "erro desconhecido"}`)
        setItens((l) => l.filter((i) => i.chave !== chave))
      }
    },
    [empresaId, bucket]
  )

  const adicionar = React.useCallback(
    async (arquivos: FileList | File[]) => {
      const lista = Array.from(arquivos)
      try {
        const supabase = criarClienteNavegador()
        const { data } = await supabase.auth.getClaims()
        const userId = data?.claims?.sub
        if (!userId) {
          toast.error("Sessão expirada. Entre novamente para anexar arquivos.")
          return
        }
        // Em paralelo: o botão de enviar fica bloqueado até todos terminarem
        await Promise.all(lista.map((arquivo) => enviarArquivo(supabase, userId, arquivo)))
      } catch (e) {
        console.error("[anexos] falha ao preparar o envio", e)
        toast.error("Não foi possível anexar os arquivos. Tente novamente.")
      }
    },
    [enviarArquivo]
  )

  const remover = React.useCallback((chave: string) => setItens((l) => l.filter((i) => i.chave !== chave)), [])
  const limpar = React.useCallback(() => setItens([]), [])

  const enviando = itens.some((i) => !i.anexo)
  const anexos = itens.flatMap((i) => (i.anexo ? [i.anexo] : []))
  return { itens, anexos, enviando, adicionar, remover, limpar }
}

export function SeletorAnexos({
  controle,
  rotulo = "Anexar arquivos",
  aceitar,
}: {
  controle: ReturnType<typeof useAnexos>
  rotulo?: string
  aceitar?: string
}) {
  const entrada = React.useRef<HTMLInputElement>(null)
  return (
    <div className="grid gap-2">
      <div>
        <input
          ref={entrada}
          type="file"
          multiple
          accept={aceitar}
          className="sr-only"
          tabIndex={-1}
          onChange={(e) => {
            if (e.target.files?.length) controle.adicionar(e.target.files)
            e.target.value = ""
          }}
        />
        <Button type="button" variant="outline" size="sm" onClick={() => entrada.current?.click()}>
          <Paperclip />
          {rotulo}
        </Button>
        <span className="ml-2 text-xs text-muted-foreground">Até 10 MB por arquivo.</span>
      </div>
      {controle.itens.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {controle.itens.map((i) => (
            <li
              key={i.chave}
              className="flex max-w-full items-center gap-1.5 rounded-md border bg-muted/50 py-1 pr-1 pl-2 text-xs"
            >
              {!i.anexo ? <Loader2 className="size-3.5 animate-spin" /> : <Paperclip className="size-3.5" />}
              <span className="truncate">{i.nome}</span>
              <span className="text-muted-foreground">{formatarTamanho(i.tamanho)}</span>
              <button
                type="button"
                onClick={() => controle.remover(i.chave)}
                aria-label={`Remover ${i.nome}`}
                className="rounded p-0.5 hover:bg-destructive/10 hover:text-destructive"
              >
                <X className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

import "server-only"

import type { schemas } from "@/lib/supabase/schemas"
import type { criarClienteServidor } from "@/lib/supabase/server"
import { BUCKET_FROTA, type ItemChecklist } from "@/lib/frota"

type Esquemas = ReturnType<typeof schemas>
type Cliente = Awaited<ReturnType<typeof criarClienteServidor>>

export type OpcaoVeiculo = { id: number; placa: string; modelo: string; ativo: boolean }
export type OpcaoUsuario = { id: number; nome: string; ativo: boolean }
export type Foto = { id: number; nome: string; url: string | null }

/** Itens do checklist, na ordem da ficha em papel. */
export async function carregarItens(frt: Esquemas["frt"]): Promise<ItemChecklist[]> {
  const { data, error } = await frt.from("itens_vistoria").select("codigo, nome").order("ordem")
  if (error) throw new Error(error.message)
  return data
}

/** Veículos próprios (os únicos que passam por vistoria). */
export async function carregarVeiculosProprios(frt: Esquemas["frt"]): Promise<OpcaoVeiculo[]> {
  const { data, error } = await frt
    .from("veiculos")
    .select("id, placa, modelo, ativo")
    .eq("proprio", true)
    .order("placa")
  if (error) throw new Error(error.message)
  return data
}

/** Equipe interna da empresa (motorista e gestor são escolhidos daqui). */
export async function carregarUsuarios(adm: Esquemas["adm"]): Promise<OpcaoUsuario[]> {
  const { data, error } = await adm.from("usuarios_internos").select("id, nome, ativo").order("nome")
  if (error) throw new Error(error.message)
  return data
}

const SELECT_VISTORIA =
  "*, veiculos(id, placa, modelo, marca, cor, proprio), " +
  "vistoria_avaliacoes(item_codigo, situacao, observacao, fase), " +
  "anexos(id, caminho, nome_arquivo, item_codigo, fase)"

export type VistoriaCompleta = {
  id: number
  tipo: string
  veiculo_id: number
  motorista_id: number | null
  ocupacao: string | null
  retirada_em: string | null
  municipio_visitado: string | null
  odometro_inicial: number | null
  documento_regular: boolean | null
  chamado_id: number | null
  obs_retirada: string | null
  gestor_id: number | null
  analise_em: string | null
  devolvido_em: string | null
  situacao_condizente: boolean | null
  odometro_final: number | null
  apto_proxima: boolean | null
  combustivel_adequado: boolean | null
  obs_entrega: string | null
  criado_em: string
  veiculos: { id: number; placa: string; modelo: string; marca: string | null; cor: string | null; proprio: boolean } | null
  vistoria_avaliacoes: { item_codigo: string; situacao: string; observacao: string | null; fase: string }[]
  anexos: { id: number; caminho: string; nome_arquivo: string; item_codigo: string | null; fase: string | null }[]
}

/** Monta o checklist do formulário para uma fase; itens sem avaliação vêm "Regular". */
export function montarAvaliacoes(
  itens: ItemChecklist[],
  vistoria: VistoriaCompleta | null,
  fase: "retirada" | "devolucao"
): Record<string, { situacao: "regular" | "alterado" | ""; observacao: string }> {
  const mapa: Record<string, { situacao: "regular" | "alterado" | ""; observacao: string }> = {}
  for (const item of itens) {
    const a = vistoria?.vistoria_avaliacoes.find((x) => x.item_codigo === item.codigo && x.fase === fase)
    mapa[item.codigo] = {
      situacao: a?.situacao === "alterado" ? "alterado" : "regular",
      observacao: a?.observacao ?? "",
    }
  }
  return mapa
}

export async function carregarVistoria(frt: Esquemas["frt"], id: number): Promise<VistoriaCompleta | null> {
  const { data, error } = await frt.from("vistorias").select(SELECT_VISTORIA).eq("id", id).maybeSingle()
  if (error) throw new Error(error.message)
  return data as unknown as VistoriaCompleta | null
}

/** Links temporários (1 h) para exibir as fotos do bucket privado. */
export async function assinarFotos(
  supabase: Cliente,
  anexos: { id: number; caminho: string; nome_arquivo: string }[]
): Promise<Foto[]> {
  if (!anexos.length) return []
  const { data } = await supabase.storage.from(BUCKET_FROTA).createSignedUrls(
    anexos.map((a) => a.caminho),
    3600
  )
  const urls = new Map((data ?? []).map((d) => [d.path, d.signedUrl]))
  return anexos.map((a) => ({ id: a.id, nome: a.nome_arquivo, url: urls.get(a.caminho) ?? null }))
}

/** Número do chamado vinculado (o PostgREST não embute entre schemas). */
export async function numeroChamado(atd: Esquemas["atd"], chamadoId: number | null) {
  if (!chamadoId) return null
  const { data } = await atd.from("chamados").select("numero, assunto").eq("id", chamadoId).maybeSingle()
  return data
}

/** Id da vistoria vindo da URL. */
export function lerId(valor: string) {
  const id = Number(valor)
  return Number.isSafeInteger(id) && id > 0 ? id : null
}

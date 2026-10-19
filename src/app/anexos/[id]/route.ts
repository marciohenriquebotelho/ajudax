import { NextResponse, type NextRequest } from "next/server"

import { criarClienteServidor } from "@/lib/supabase/server"

/**
 * Download de anexo por URL assinada de curta duração. A leitura da linha em
 * atendimento.anexos passa pelo RLS: quem não vê o chamado (ou a nota interna)
 * recebe 404.
 */
export async function GET(_request: NextRequest, { params }: RouteContext<"/anexos/[id]">) {
  const { id } = await params
  const anexoId = Number(id)
  if (!Number.isSafeInteger(anexoId) || anexoId <= 0) {
    return new NextResponse("Anexo não encontrado", { status: 404 })
  }

  const supabase = await criarClienteServidor()
  const { data: anexo } = await supabase
    .from("anexos")
    .select("caminho, nome_arquivo")
    .eq("id", anexoId)
    .maybeSingle()
  if (!anexo) return new NextResponse("Anexo não encontrado", { status: 404 })

  const { data, error } = await supabase.storage
    .from("anexos")
    .createSignedUrl(anexo.caminho, 60, { download: anexo.nome_arquivo })
  if (error || !data) return new NextResponse("Não foi possível gerar o link do anexo", { status: 500 })

  return NextResponse.redirect(data.signedUrl)
}

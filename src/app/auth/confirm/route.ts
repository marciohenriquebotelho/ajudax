import type { EmailOtpType } from "@supabase/supabase-js"
import { NextResponse, type NextRequest } from "next/server"

import { criarClienteServidor } from "@/lib/supabase/server"

/**
 * Destino dos links de e-mail do Supabase Auth (convite e recuperação).
 * Os templates de e-mail precisam apontar para cá, por exemplo:
 *   {{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=invite&next=/definir-senha
 *   {{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/definir-senha
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl
  const tokenHash = searchParams.get("token_hash")
  const tipo = searchParams.get("type") as EmailOtpType | null
  const proximo = searchParams.get("next") ?? "/"
  // Só caminhos internos: evita redirecionamento aberto para outro site.
  const destinoSeguro = proximo.startsWith("/") && !proximo.startsWith("//") ? proximo : "/"

  if (tokenHash && tipo) {
    const supabase = await criarClienteServidor()
    const { error } = await supabase.auth.verifyOtp({ type: tipo, token_hash: tokenHash })
    if (!error) {
      return NextResponse.redirect(new URL(destinoSeguro, request.url))
    }
  }

  const erro = new URL("/login", request.url)
  erro.searchParams.set("erro", "link")
  return NextResponse.redirect(erro)
}

// Edge Function "enviar-emails"
// Chamada pelo pg_cron (job ajudax-emails) a cada minuto. Reserva até 20
// e-mails da fila, envia pelo Resend e devolve o resultado ao banco, que
// agenda novas tentativas em caso de falha.
//
// Variáveis (supabase secrets set ...):
//   ENVIAR_EMAILS_SEGREDO  segredo exigido no header x-ajudax-segredo
//   RESEND_API_KEY         chave da API do Resend
//   EMAIL_REMETENTE        ex.: notificacoes@ajudax.com.br (domínio verificado no Resend)
//   EMAIL_REPLY_TO         opcional
//   APP_URL                ex.: https://app.ajudax.com.br
// SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY são injetadas pelo Supabase.

import { createClient } from "jsr:@supabase/supabase-js@2"

import { renderizar, type Dados } from "./modelos.ts"

const LOTE = 20

function env(nome: string, obrigatoria = true) {
  const valor = Deno.env.get(nome) ?? ""
  if (obrigatoria && !valor) throw new Error(`Variável ${nome} não configurada`)
  return valor
}

/** Comparação em tempo constante para o segredo. */
function segredoConfere(recebido: string, esperado: string) {
  const a = new TextEncoder().encode(recebido)
  const b = new TextEncoder().encode(esperado)
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i]
  return diff === 0
}

type ItemFila = {
  id: number
  destinatario: string
  modelo: string
  dados: Record<string, unknown>
}

async function enviarResend(item: ItemFila, conteudo: { assunto: string; html: string; texto: string }, empresa: string) {
  const remetenteNome = empresa.replace(/["<>]/g, "").trim() || "Ajudax"
  const corpo: Record<string, unknown> = {
    from: `${remetenteNome} <${env("EMAIL_REMETENTE")}>`,
    to: [item.destinatario],
    subject: conteudo.assunto,
    html: conteudo.html,
    text: conteudo.texto,
    headers: { "X-Entity-Ref-ID": `ajudax-${item.id}` },
  }
  const replyTo = env("EMAIL_REPLY_TO", false)
  if (replyTo) corpo.reply_to = replyTo

  const resposta = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env("RESEND_API_KEY")}`,
      "Content-Type": "application/json",
      // Evita envio duplicado se a mesma reserva for reprocessada
      "Idempotency-Key": `ajudax-email-${item.id}`,
    },
    body: JSON.stringify(corpo),
  })
  if (!resposta.ok) {
    const detalhe = await resposta.text().catch(() => "")
    throw new Error(`Resend ${resposta.status}: ${detalhe.slice(0, 500)}`)
  }
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Método não permitido", { status: 405 })

  let segredo: string
  try {
    segredo = env("ENVIAR_EMAILS_SEGREDO")
  } catch (e) {
    return new Response((e as Error).message, { status: 500 })
  }
  if (!segredoConfere(req.headers.get("x-ajudax-segredo") ?? "", segredo)) {
    return new Response("Não autorizado", { status: 401 })
  }

  const supabase = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const atd = supabase.schema("atendimento")

  const { data: fila, error } = await atd.rpc("servico_reservar_emails", { p_limite: LOTE })
  if (error) return new Response(`Erro ao reservar e-mails: ${error.message}`, { status: 500 })

  const appUrl = env("APP_URL")
  let enviados = 0
  let falhas = 0

  for (const item of (fila ?? []) as ItemFila[]) {
    let erro: string | null = null
    try {
      const dados = item.dados as unknown as Dados & { mensagem_id?: number }
      // Resposta da equipe: inclui o texto da mensagem pública (nunca nota interna)
      if (item.modelo === "resposta_atendente" && dados.mensagem_id) {
        const { data: msg } = await atd
          .from("mensagens")
          .select("corpo")
          .eq("id", dados.mensagem_id)
          .eq("interna", false)
          .maybeSingle()
        dados.mensagem = msg?.corpo ?? null
      }
      const conteudo = renderizar(item.modelo, dados, appUrl)
      if (!conteudo) throw new Error(`Modelo de e-mail desconhecido: ${item.modelo}`)
      await enviarResend(item, conteudo, dados.empresa)
      enviados++
    } catch (e) {
      erro = (e as Error).message || "Falha desconhecida"
      falhas++
    }
    const { error: erroConclusao } = await atd.rpc("servico_concluir_email", { p_id: item.id, p_erro: erro })
    if (erroConclusao) console.error(`Não foi possível concluir o e-mail ${item.id}:`, erroConclusao.message)
  }

  return Response.json({ reservados: fila?.length ?? 0, enviados, falhas })
})

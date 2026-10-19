// Modelos de e-mail ao solicitante (HTML simples, compatível com clientes de e-mail).
// Layout em tabelas e estilos inline; sem imagens externas.

export type Dados = {
  numero: string
  assunto: string
  empresa: string
  solicitante: string
  link_portal: string
  mensagem?: string | null
}

type Modelo = { assunto: string; titulo: string; paragrafos: string[]; rotuloBotao: string; sufixoLink?: string }

const escapar = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")

function modelo(codigo: string, d: Dados): Modelo | null {
  const ref = `<strong>${escapar(d.numero)}</strong> — ${escapar(d.assunto)}`
  switch (codigo) {
    case "chamado_aberto":
      return {
        assunto: `[${d.numero}] Recebemos seu chamado`,
        titulo: "Recebemos seu chamado",
        paragrafos: [
          `Olá, ${escapar(d.solicitante)}.`,
          `Seu chamado foi registrado com o protocolo ${ref}.`,
          "A equipe já foi avisada e você acompanha o andamento pelo portal.",
        ],
        rotuloBotao: "Ver chamado",
      }
    case "resposta_atendente":
      return {
        assunto: `[${d.numero}] Nova resposta da equipe`,
        titulo: "Nova resposta no seu chamado",
        paragrafos: [
          `Olá, ${escapar(d.solicitante)}.`,
          `A equipe respondeu ao chamado ${ref}.`,
          ...(d.mensagem
            ? [
                `<span style="display:block;border-left:3px solid #0284c7;padding:8px 12px;background:#f1f5f9;color:#334155;white-space:pre-wrap">${escapar(
                  d.mensagem.length > 1200 ? `${d.mensagem.slice(0, 1200)}…` : d.mensagem
                )}</span>`,
              ]
            : []),
        ],
        rotuloBotao: "Ver chamado",
      }
    case "aguardando_solicitante":
      return {
        assunto: `[${d.numero}] Precisamos da sua resposta`,
        titulo: "Precisamos da sua resposta",
        paragrafos: [
          `Olá, ${escapar(d.solicitante)}.`,
          `O chamado ${ref} está aguardando uma informação sua para continuar.`,
          "Enquanto isso, o prazo de atendimento fica pausado.",
        ],
        rotuloBotao: "Responder no portal",
      }
    case "chamado_concluido":
      return {
        assunto: `[${d.numero}] Chamado concluído — avalie o atendimento`,
        titulo: "Seu chamado foi concluído",
        paragrafos: [
          `Olá, ${escapar(d.solicitante)}.`,
          `A equipe concluiu o atendimento do chamado ${ref}.`,
          "Conte como foi o atendimento: leva menos de um minuto. Se o problema continua, você pode reabrir o chamado pelo portal dentro do prazo.",
        ],
        rotuloBotao: "Avaliar atendimento",
        sufixoLink: "?avaliar=1",
      }
    default:
      return null
  }
}

/** Monta assunto, HTML e texto puro. Devolve null para modelo desconhecido. */
export function renderizar(codigo: string, d: Dados, appUrl: string) {
  const m = modelo(codigo, d)
  if (!m) return null
  const link = `${appUrl.replace(/\/$/, "")}${d.link_portal}${m.sufixoLink ?? ""}`
  const aviso = "Responda pelo portal; respostas a este e-mail não chegam à equipe."

  const html = `<!doctype html>
<html lang="pt-BR">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapar(m.assunto)}</title></head>
<body style="margin:0;padding:0;background:#eef3fa;font-family:Arial,Helvetica,sans-serif;color:#0f172a">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef3fa;padding:24px 12px">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px">
<tr><td style="padding:20px 28px;border-bottom:1px solid #e2e8f0;font-size:14px;font-weight:bold;color:#0284c7">${escapar(d.empresa)}</td></tr>
<tr><td style="padding:28px">
<h1 style="margin:0 0 16px;font-size:20px;line-height:1.3;color:#0f172a">${escapar(m.titulo)}</h1>
${m.paragrafos.map((p) => `<p style="margin:0 0 14px;font-size:15px;line-height:1.55">${p}</p>`).join("\n")}
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0 8px"><tr>
<td style="border-radius:8px;background:#0284c7"><a href="${escapar(link)}" style="display:inline-block;padding:12px 22px;font-size:15px;font-weight:bold;color:#ffffff;text-decoration:none;border-radius:8px">${escapar(m.rotuloBotao)}</a></td>
</tr></table>
<p style="margin:16px 0 0;font-size:12px;color:#64748b">Se o botão não funcionar, copie este endereço no navegador:<br><a href="${escapar(link)}" style="color:#0284c7;word-break:break-all">${escapar(link)}</a></p>
</td></tr>
<tr><td style="padding:16px 28px;border-top:1px solid #e2e8f0;font-size:12px;color:#64748b;background:#f8fafc;border-radius:0 0 12px 12px">${aviso}</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`

  const textoPlano = [
    m.titulo,
    "",
    ...m.paragrafos.map((p) => p.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"')),
    "",
    `${m.rotuloBotao}: ${link}`,
    "",
    aviso,
  ].join("\n")

  return { assunto: m.assunto, html, texto: textoPlano }
}

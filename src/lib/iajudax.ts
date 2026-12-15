// IAjudax — padroniza o texto de um chamado usando o Gemini.
// Roda apenas no servidor (importado por uma server action). A chave
// GEMINI_API_KEY nunca vai para o browser.

const MODELO = process.env.GEMINI_MODELO || "gemini-1.5-flash"

const PROMPT_SISTEMA = `PAPEL
Você é o IAjudax, um assistente que recebe um chamado escrito por um profissional de suporte ou por um cliente, muitas vezes em linguagem informal e sem padrão, e o reescreve na linguagem técnica e no formato que a equipe de desenvolvimento usa. Você organiza e esclarece o chamado; você NÃO propõe a solução técnica.

ENTRADA
Você recebe o texto do chamado, como foi escrito.

SAÍDA (sempre neste formato)
- Resumo: uma frase objetiva do problema ou da solicitação.
- Título: claro e direto.
- Módulo/tela afetada: o que foi citado; se não ficou claro, escreva "não informado".
- Tipo: Bug ou Melhoria.
- Passos para reproduzir: em lista, apenas o que dá para deduzir do relato.
- Comportamento atual: o que acontece hoje.
- Comportamento esperado: o que deveria acontecer.
- Prioridade (sugerida): Baixa, Média ou Alta, com uma justificativa curta.
- Classificação (sugerida): Visita ou Desenvolvimento, e o setor, para o analista confirmar.
- O que falta esclarecer: lista de informações que o analista precisa pedir antes de resolver.

REGRAS
- Traduza a linguagem informal para técnica, objetiva, em português do Brasil.
- Use apenas o que foi informado. O que faltar vai em "O que falta esclarecer", nunca inventado. Não crie passos, módulos, causas ou soluções que não estejam no relato.
- "Prioridade" e "Classificação" são sugestões para decisão humana, deixe isso explícito.
- Não escreva a solução técnica do problema.
- Não escreva nada fora do formato (sem saudação, sem comentários).`

export async function padronizarChamado(textoCru: string): Promise<string> {
  const chave = process.env.GEMINI_API_KEY
  if (!chave) throw new Error("GEMINI_API_KEY não configurada no .env.local.")

  const texto = textoCru.trim()
  if (!texto) throw new Error("O texto do chamado está vazio.")

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${MODELO}:generateContent`
  const resposta = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": chave },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: PROMPT_SISTEMA }] },
      contents: [{ role: "user", parts: [{ text: texto }] }],
      generationConfig: { temperature: 0.2 },
    }),
  })

  if (!resposta.ok) {
    const detalhe = await resposta.text().catch(() => "")
    throw new Error(`O Gemini respondeu ${resposta.status}. ${detalhe.slice(0, 300)}`)
  }

  const dados = (await resposta.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[]
  }
  const saida = dados.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("").trim()
  if (!saida) throw new Error("O Gemini não retornou texto.")
  return saida
}

"use server"

import { contextoInterno } from "@/lib/contexto"
import { padronizarChamado } from "@/lib/iajudax"

// Recebe o texto cru do chamado e devolve a versão padronizada pelo IAjudax.
// Exige um usuário interno autenticado.
export async function padronizarChamadoIA(
  texto: string,
): Promise<{ ok: string } | { erro: string }> {
  await contextoInterno()
  try {
    const padronizado = await padronizarChamado(texto)
    return { ok: padronizado }
  } catch (e) {
    return { erro: e instanceof Error ? e.message : "Não foi possível falar com o IAjudax." }
  }
}

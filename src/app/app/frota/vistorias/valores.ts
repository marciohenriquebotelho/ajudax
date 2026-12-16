import type { ItemChecklist } from "@/lib/frota"
import { boolParaSimNao, paraCampoDataHora } from "@/lib/frota"
import type { VistoriaCompleta } from "./dados"
import type { ValoresVistoria } from "./formulario"

/** Valores iniciais do formulário: ficha em branco ou vistoria existente. */
export function valoresVistoria(
  itens: ItemChecklist[],
  fuso: string,
  base: {
    vistoria?: VistoriaCompleta
    chamadoNumero?: string | null
    veiculoId?: number
    motoristaId?: number
    gestorId?: number
    odometroInicial?: number
    analiseInicial?: Date | null
  }
): ValoresVistoria {
  const v = base.vistoria
  const avaliacoes: ValoresVistoria["avaliacoes"] = {}
  for (const item of itens) {
    const a = v?.vistoria_avaliacoes.find((x) => x.item_codigo === item.codigo)
    avaliacoes[item.codigo] = {
      // Vistoria nova já começa com tudo em "Regular"; existente mantém o que foi salvo.
      situacao: a?.situacao === "regular" || a?.situacao === "alterado" ? a.situacao : v ? "" : "regular",
      observacao: a?.observacao ?? "",
    }
  }
  const id = (n: number | null | undefined) => (n ? String(n) : "")
  return {
    veiculoId: id(v?.veiculo_id ?? base.veiculoId),
    motoristaId: id(v ? v.motorista_id : base.motoristaId),
    ocupacao: v?.ocupacao ?? "",
    // Retirada nova já vem com a data/hora de agora (abertura da vistoria).
    retiradaEm: paraCampoDataHora(v ? v.retirada_em : new Date(), fuso),
    municipio: v?.municipio_visitado ?? "",
    // Odômetro inicial puxa o da última vistoria do veículo quando é nova.
    odometroInicial: v?.odometro_inicial?.toString() ?? base.odometroInicial?.toString() ?? "",
    documentoRegular: boolParaSimNao(v?.documento_regular),
    chamadoNumero: base.chamadoNumero ?? "",
    obsRetirada: v?.obs_retirada ?? "",
    gestorId: id(v ? v.gestor_id : base.gestorId),
    // Vistoria de viagem nova começa sem "Análise" (conferência é feita depois,
    // na devolução). Só o trâmite inicial já nasce com a data preenchida.
    analiseEm: paraCampoDataHora(v ? v.analise_em : (base.analiseInicial ?? null), fuso),
    devolvidoEm: paraCampoDataHora(v?.devolvido_em, fuso),
    situacaoCondizente: boolParaSimNao(v?.situacao_condizente),
    odometroFinal: v?.odometro_final?.toString() ?? "",
    aptoProxima: boolParaSimNao(v?.apto_proxima),
    combustivelAdequado: boolParaSimNao(v?.combustivel_adequado),
    obsEntrega: v?.obs_entrega ?? "",
    avaliacoes,
  }
}

import type { ItemChecklist } from "@/lib/frota"
import { boolParaSimNao, paraCampoDataHora } from "@/lib/frota"
import type { VistoriaCompleta } from "./dados"
import type { ValoresVistoria } from "./formulario"

/** Valores iniciais do formulário: ficha em branco ou vistoria existente. */
export function valoresVistoria(
  itens: ItemChecklist[],
  fuso: string,
  base: { vistoria?: VistoriaCompleta; chamadoNumero?: string | null; veiculoId?: number; motoristaId?: number; gestorId?: number }
): ValoresVistoria {
  const v = base.vistoria
  const avaliacoes: ValoresVistoria["avaliacoes"] = {}
  for (const item of itens) {
    const a = v?.vistoria_avaliacoes.find((x) => x.item_codigo === item.codigo)
    avaliacoes[item.codigo] = {
      situacao: a?.situacao === "regular" || a?.situacao === "alterado" ? a.situacao : "",
      observacao: a?.observacao ?? "",
    }
  }
  const id = (n: number | null | undefined) => (n ? String(n) : "")
  return {
    veiculoId: id(v?.veiculo_id ?? base.veiculoId),
    motoristaId: id(v ? v.motorista_id : base.motoristaId),
    ocupacao: v?.ocupacao ?? "",
    retiradaEm: paraCampoDataHora(v?.retirada_em, fuso),
    municipio: v?.municipio_visitado ?? "",
    odometroInicial: v?.odometro_inicial?.toString() ?? "",
    documentoRegular: boolParaSimNao(v?.documento_regular),
    chamadoNumero: base.chamadoNumero ?? "",
    obsRetirada: v?.obs_retirada ?? "",
    gestorId: id(v ? v.gestor_id : base.gestorId),
    analiseEm: paraCampoDataHora(v ? v.analise_em : new Date(), fuso),
    devolvidoEm: paraCampoDataHora(v?.devolvido_em, fuso),
    situacaoCondizente: boolParaSimNao(v?.situacao_condizente),
    odometroFinal: v?.odometro_final?.toString() ?? "",
    aptoProxima: boolParaSimNao(v?.apto_proxima),
    combustivelAdequado: boolParaSimNao(v?.combustivel_adequado),
    obsEntrega: v?.obs_entrega ?? "",
    avaliacoes,
  }
}

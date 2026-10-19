import type { Metadata } from "next"
import { Suspense } from "react"

import { CabecalhoPagina } from "@/components/cabecalho-pagina"
import { CarregandoTabela, ErroCarregar } from "@/components/tabela-estados"
import { contextoAdmin } from "@/lib/contexto"
import { FormSenhaPadrao } from "./form-senha-padrao"
import { FormParametros } from "./formulario"

export const metadata: Metadata = { title: "Parâmetros" }

export default function ParametrosPagina() {
  return (
    <>
      <CabecalhoPagina
        titulo="Parâmetros"
        descricao="Regras de distribuição, reabertura, aviso de SLA, protocolo e acesso dos solicitantes."
      />
      <Suspense fallback={<CarregandoTabela linhas={6} />}>
        <ConteudoParametros />
      </Suspense>
    </>
  )
}

async function ConteudoParametros() {
  const { adm, atd } = await contextoAdmin()
  const [parametros, regras, unidades, acesso] = await Promise.all([
    atd
      .from("parametros_empresa")
      .select("regra_distribuicao, dias_reabertura, aviso_sla_valor, aviso_sla_unidade, prefixo_protocolo")
      .maybeSingle(),
    atd.from("regras_distribuicao").select("codigo, nome, descricao").order("nome"),
    atd.from("unidades_tempo").select("codigo, nome").order("minutos"),
    adm.from("parametros_acesso").select("senha_padrao_solicitante").maybeSingle(),
  ])
  if (parametros.error || !parametros.data || regras.error || unidades.error || acesso.error) {
    return <ErroCarregar oQue="os parâmetros" />
  }

  return (
    <>
      <FormParametros
        parametros={parametros.data}
        regras={regras.data.map((r) => ({ valor: r.codigo, rotulo: r.nome, descricao: r.descricao }))}
        unidades={unidades.data.map((u) => ({ valor: u.codigo, rotulo: u.nome }))}
      />
      <FormSenhaPadrao senhaAtual={acesso.data?.senha_padrao_solicitante ?? null} />
    </>
  )
}

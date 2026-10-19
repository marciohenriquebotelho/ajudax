import type { Metadata } from "next"
import { Suspense } from "react"
import { Users } from "lucide-react"

import { CabecalhoPagina } from "@/components/cabecalho-pagina"
import { EstadoVazio } from "@/components/estado-vazio"
import { CarregandoTabela, ErroCarregar, MolduraTabela } from "@/components/tabela-estados"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { contextoAdmin } from "@/lib/contexto"
import { SELECT_SETOR, setoresParaOpcoes } from "@/lib/setores"
import { ConvidarMembro, EditarMembro, ReenviarConvite } from "./dialogos"

export const metadata: Metadata = { title: "Equipe" }

export default function Equipe() {
  return (
    <Suspense
      fallback={
        <>
          <CabecalhoPagina titulo="Equipe" />
          <CarregandoTabela />
        </>
      }
    >
      <ConteudoEquipe />
    </Suspense>
  )
}

async function ConteudoEquipe() {
  const { sessao, adm } = await contextoAdmin()
  const [membros, setores, perfis, convites] = await Promise.all([
    adm
      .from("usuarios_internos")
      .select("id, user_id, nome, email, perfil, ativo, disponivel, usuario_setores(setor_id)")
      .order("ativo", { ascending: false })
      .order("nome"),
    adm.from("setores").select(SELECT_SETOR),
    adm.from("perfis").select("codigo, nome, descricao").order("ordem"),
    adm.rpc("situacao_convites"),
  ])
  const listaSetores = setoresParaOpcoes(setores.data ?? [])
  const nomeSetor = new Map(listaSetores.map((s) => [s.id, s.nome]))
  const opcoesPerfil = (perfis.data ?? []).map((p) => ({ valor: p.codigo, rotulo: p.nome, descricao: p.descricao }))
  const nomePerfil = new Map(opcoesPerfil.map((p) => [p.valor, p.rotulo]))
  const pendentes = new Set((convites.data ?? []).filter((c) => c.convite_pendente).map((c) => c.user_id))

  const cabecalho = (
    <CabecalhoPagina
      titulo="Equipe"
      descricao="Atendentes, supervisores e administradores, e os setores que cada um atende."
      acoes={<ConvidarMembro setores={listaSetores} perfis={opcoesPerfil} />}
    />
  )
  if (membros.error) {
    return (
      <>
        {cabecalho}
        <ErroCarregar oQue="a equipe" />
      </>
    )
  }
  if (!membros.data.length) {
    return (
      <>
        {cabecalho}
        <EstadoVazio icone={Users} titulo="Nenhum usuário na equipe" />
      </>
    )
  }


  return (
    <>
      {cabecalho}
      <MolduraTabela>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nome</TableHead>
              <TableHead>Perfil</TableHead>
              <TableHead>Setores</TableHead>
              <TableHead>Situação</TableHead>
              <TableHead className="text-right">
                <span className="sr-only">Ações</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {membros.data.map((m) => {
              const setoresIds = m.usuario_setores.map((s) => s.setor_id)
              const pendente = pendentes.has(m.user_id)
              return (
                <TableRow key={m.id} className={m.ativo ? undefined : "opacity-60"}>
                  <TableCell>
                    <p className="font-semibold">{m.nome}</p>
                    <p className="text-xs text-muted-foreground">{m.email}</p>
                  </TableCell>
                  <TableCell>{nomePerfil.get(m.perfil) ?? m.perfil}</TableCell>
                  <TableCell>
                    <div className="flex max-w-xs flex-wrap gap-1">
                      {setoresIds.length === 0 ? (
                        <span className="text-sm text-muted-foreground">—</span>
                      ) : (
                        setoresIds.map((id) => (
                          <Badge key={id} variant="outline">
                            {nomeSetor.get(id)}
                          </Badge>
                        ))
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    {!m.ativo ? (
                      <Badge variant="neutra">Inativo</Badge>
                    ) : pendente ? (
                      <Badge variant="alerta">Convite pendente</Badge>
                    ) : m.disponivel ? (
                      <Badge variant="sucesso">Presente</Badge>
                    ) : (
                      <Badge variant="neutra">Ausente</Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      {m.ativo && pendente && <ReenviarConvite email={m.email} />}
                      <EditarMembro
                        membro={{
                          id: m.id,
                          nome: m.nome,
                          email: m.email,
                          perfil: m.perfil,
                          ativo: m.ativo,
                          setores: setoresIds,
                          euMesmo: m.id === sessao.usuarioId,
                        }}
                        setores={listaSetores}
                        perfis={opcoesPerfil}
                      />
                    </div>
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </MolduraTabela>
    </>
  )
}

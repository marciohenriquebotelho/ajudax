import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Suspense } from "react"
import { ArrowLeft, Users } from "lucide-react"

import { CabecalhoPagina } from "@/components/cabecalho-pagina"
import { EstadoVazio } from "@/components/estado-vazio"
import { CarregandoTabela, ErroCarregar, MolduraTabela } from "@/components/tabela-estados"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { nomesSetores, setoresParaOpcoes } from "@/lib/setores"
import { schemas } from "@/lib/supabase/schemas"
import { criarClienteServidor } from "@/lib/supabase/server"
import { BotaoAcessarEmpresa } from "../../botao-acessar"
import { AdicionarUsuario, EditarUsuario, RedefinirSenha } from "./dialogos"

export const metadata: Metadata = { title: "Usuários da empresa" }

// O super admin não pertence a uma empresa: datas no fuso padrão da plataforma.
const formatoData = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "America/Sao_Paulo",
})

export default function UsuariosEmpresa({ params }: PageProps<"/plataforma/empresas/[slug]">) {
  return (
    <>
      <Link
        href="/plataforma/empresas"
        className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        Empresas
      </Link>
      <Suspense fallback={<CarregandoTabela linhas={6} />}>
        <ConteudoUsuarios params={params} />
      </Suspense>
    </>
  )
}

async function ConteudoUsuarios({ params }: { params: PageProps<"/plataforma/empresas/[slug]">["params"] }) {
  const { slug } = await params
  const supabase = await criarClienteServidor()
  const { adm } = schemas(supabase)

  // A lista da plataforma é pequena e já confere o super admin; o slug não muda.
  const { data: empresas, error: erroEmpresas } = await adm.rpc("empresas_plataforma")
  if (erroEmpresas) return <ErroCarregar oQue="a empresa" detalhe={erroEmpresas.message} />
  const empresa = empresas.find((e) => e.slug === slug)
  if (!empresa) notFound()

  const [usuarios, setores, perfis] = await Promise.all([
    adm.rpc("usuarios_empresa_plataforma", { p_empresa: empresa.id }),
    adm.rpc("setores_empresa_plataforma", { p_empresa: empresa.id }),
    adm.from("perfis").select("codigo, nome, descricao").order("ordem"),
  ])
  const listaSetores = setoresParaOpcoes(setores.data ?? [])
  const nomeSetor = nomesSetores(setores.data ?? [])
  const opcoesPerfil = (perfis.data ?? []).map((p) => ({ valor: p.codigo, rotulo: p.nome, descricao: p.descricao }))
  const nomePerfil = new Map(opcoesPerfil.map((p) => [p.valor, p.rotulo]))

  const cabecalho = (
    <CabecalhoPagina
      titulo={empresa.nome}
      descricao="Equipe interna da empresa: atendentes, supervisores e administradores."
      selo={empresa.ativo ? <Badge variant="sucesso">Ativa</Badge> : <Badge variant="neutra">Inativa</Badge>}
      acoes={
        <>
          {empresa.ativo && empresa.administradores > 0 && (
            <BotaoAcessarEmpresa empresa={{ id: empresa.id, nome: empresa.nome }} variant="outline" />
          )}
          <AdicionarUsuario empresaId={empresa.id} setores={listaSetores} perfis={opcoesPerfil} />
        </>
      }
    />
  )
  if (usuarios.error) {
    return (
      <>
        {cabecalho}
        <ErroCarregar oQue="os usuários" detalhe={usuarios.error.message} />
      </>
    )
  }
  if (!usuarios.data.length) {
    return (
      <>
        {cabecalho}
        <EstadoVazio
          icone={Users}
          titulo="Nenhum usuário nesta empresa"
          descricao="Adicione o primeiro administrador para a empresa começar a usar o Ajudax."
        />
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
              <TableHead>Último acesso</TableHead>
              <TableHead className="text-right">
                <span className="sr-only">Ações</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {usuarios.data.map((u) => (
              <TableRow key={u.id} className={u.ativo ? undefined : "opacity-60"}>
                <TableCell>
                  <p className="font-semibold">{u.nome}</p>
                  <p className="text-xs text-muted-foreground">{u.email}</p>
                </TableCell>
                <TableCell>{nomePerfil.get(u.perfil) ?? u.perfil}</TableCell>
                <TableCell>
                  <div className="flex max-w-xs flex-wrap gap-1">
                    {u.setores.length === 0 ? (
                      <span className="text-sm text-muted-foreground">—</span>
                    ) : (
                      u.setores.map((id) => (
                        <Badge key={id} variant="outline">
                          {nomeSetor.get(id)}
                        </Badge>
                      ))
                    )}
                  </div>
                </TableCell>
                <TableCell>
                  {!u.ativo ? (
                    <Badge variant="neutra">Inativo</Badge>
                  ) : u.convite_pendente ? (
                    <Badge variant="alerta">Convite pendente</Badge>
                  ) : (
                    <Badge variant="sucesso">Ativo</Badge>
                  )}
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {u.ultimo_acesso_em ? formatoData.format(new Date(u.ultimo_acesso_em)) : "—"}
                </TableCell>
                <TableCell>
                  <div className="flex justify-end gap-1">
                    {u.ativo && (
                      <RedefinirSenha
                        empresaId={empresa.id}
                        usuario={{ id: u.id, nome: u.nome, email: u.email }}
                      />
                    )}
                    <EditarUsuario
                      usuario={{
                        id: u.id,
                        nome: u.nome,
                        email: u.email,
                        perfil: u.perfil,
                        ativo: u.ativo,
                        setores: u.setores,
                      }}
                      setores={listaSetores}
                      perfis={opcoesPerfil}
                    />
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </MolduraTabela>
    </>
  )
}

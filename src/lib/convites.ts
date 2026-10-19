import "server-only"

import { criarClienteAdmin } from "@/lib/supabase/admin"
import { criarClienteServidor } from "@/lib/supabase/server"

type ClienteAdmin = ReturnType<typeof criarClienteAdmin>

function urlApp() {
  return process.env.APP_URL ?? "http://localhost:3000"
}

/**
 * Cria o acesso de um usuário no Supabase Auth e o cadastro dele (interno ou
 * solicitante) com a service role. Se o cadastro falhar, desfaz o usuário
 * do Auth para o e-mail poder ser usado de novo.
 *
 * Sem `senhaInicial`, manda o convite por e-mail. Com ela, cria o usuário já
 * confirmado com essa senha e a marca `trocar_senha` no app_metadata (que só
 * o servidor altera): o proxy obriga a troca no primeiro acesso.
 * Devolve a mensagem de erro, ou null quando deu certo.
 */
export async function convidarUsuario(
  email: string,
  nome: string,
  criarCadastro: (admin: ClienteAdmin, userId: string) => Promise<string | null>,
  senhaInicial?: string | null
): Promise<string | null> {
  let admin: ClienteAdmin
  try {
    admin = criarClienteAdmin()
  } catch {
    return "O servidor está sem a chave de serviço do Supabase (SUPABASE_SERVICE_ROLE_KEY)."
  }

  const { data, error } = senhaInicial
    ? await admin.auth.admin.createUser({
        email,
        password: senhaInicial,
        email_confirm: true,
        user_metadata: { nome },
        app_metadata: { trocar_senha: true },
      })
    : await admin.auth.admin.inviteUserByEmail(email, {
        data: { nome },
        redirectTo: `${urlApp()}/definir-senha`,
      })
  if (error || !data.user) {
    const jaExiste =
      error?.code === "email_exists" || error?.message.toLowerCase().includes("already been registered")
    return jaExiste
      ? "Este e-mail já tem acesso ao Ajudax. Use outro e-mail."
      : "Não foi possível enviar o convite. Tente novamente."
  }

  const erroCadastro = await criarCadastro(admin, data.user.id)
  if (erroCadastro) {
    await admin.auth.admin.deleteUser(data.user.id)
    return erroCadastro
  }
  return null
}

/**
 * Reenvia o acesso para quem ainda não entrou: manda o e-mail de definição
 * de senha (mesmo destino do convite: /auth/confirm -> /definir-senha).
 */
export async function reenviarAcesso(email: string): Promise<string | null> {
  const supabase = await criarClienteServidor()
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${urlApp()}/definir-senha`,
  })
  return error ? "Não foi possível reenviar o acesso. Tente novamente em alguns minutos." : null
}

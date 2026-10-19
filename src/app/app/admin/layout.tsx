import { exigirPerfil } from "@/lib/sessao"

/** Toda a administração da empresa é restrita ao perfil administrador. */
export default async function LayoutAdmin({ children }: LayoutProps<"/app/admin">) {
  await exigirPerfil("administrador")
  return children
}

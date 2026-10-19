import { redirect } from "next/navigation"

/** O proxy envia cada usuário para sua área; sem sessão, cai no login. */
export default function Inicio() {
  redirect("/login")
}

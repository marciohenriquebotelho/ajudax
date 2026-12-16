import { redirect } from "next/navigation"

// A conferência é feita na própria ficha da vistoria (modo edição), pré-preenchida.
export default async function Conferencia({ params }: PageProps<"/app/frota/vistorias/[id]/conferencia">) {
  const { id } = await params
  redirect(`/app/frota/vistorias/${id}/editar`)
}

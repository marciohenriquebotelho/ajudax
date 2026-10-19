import type { Metadata } from "next"
import localFont from "next/font/local"

import { Toaster } from "@/components/ui/sonner"
import "./globals.css"

// Plus Jakarta Sans (OFL) embutida: não depende do Google Fonts no build nem na VPS.
// O subconjunto latino cobre todos os acentos do português.
const jakarta = localFont({
  src: "./fontes/plus-jakarta-sans-latin-wght-normal.woff2",
  variable: "--font-jakarta",
  weight: "200 800",
  display: "swap",
})

export const metadata: Metadata = {
  title: { default: "Ajudax", template: "%s · Ajudax" },
  description: "Central de atendimento e chamados",
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${jakarta.variable} h-full`}>
      <body className="min-h-full">
        {children}
        <Toaster />
      </body>
    </html>
  )
}

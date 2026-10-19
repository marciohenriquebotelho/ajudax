"use client"

import * as React from "react"

import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

/** Campo de formulário com rótulo e mensagem de erro (react-hook-form). */
export const Campo = React.forwardRef<
  HTMLInputElement,
  React.ComponentProps<typeof Input> & { rotulo: string; erro?: string; extra?: React.ReactNode }
>(function Campo({ rotulo, erro, extra, id, ...props }, ref) {
  const gerado = React.useId()
  const campoId = id ?? gerado
  return (
    <div className="grid gap-2">
      <div className="flex items-center justify-between">
        <Label htmlFor={campoId}>{rotulo}</Label>
        {extra}
      </div>
      <Input
        ref={ref}
        id={campoId}
        aria-invalid={Boolean(erro)}
        aria-describedby={erro ? `${campoId}-erro` : undefined}
        {...props}
      />
      {erro && (
        <p id={`${campoId}-erro`} className="text-xs font-medium text-destructive">
          {erro}
        </p>
      )}
    </div>
  )
})

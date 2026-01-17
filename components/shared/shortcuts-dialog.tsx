"use client"

import { useEffect, useState } from "react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { IconKeyboard } from "@tabler/icons-react"

interface Shortcut {
  keys: string[]
  description: string
}

interface ShortcutCategory {
  title: string
  shortcuts: Shortcut[]
}

const SHORTCUT_CATEGORIES: ShortcutCategory[] = [
  {
    title: "Navegación",
    shortcuts: [
      { keys: ["⌘/Ctrl", "K"], description: "Abrir búsqueda global" },
      { keys: ["⌘/Ctrl", "\\"], description: "Toggle sidebar" },
      { keys: ["⌘/Ctrl", "?"], description: "Mostrar atajos" },
    ],
  },
  {
    title: "Editor",
    shortcuts: [
      { keys: ["⌘/Ctrl", "S"], description: "Guardar página" },
      { keys: ["⌘/Ctrl", "B"], description: "Negrita" },
      { keys: ["⌘/Ctrl", "I"], description: "Itálica" },
      { keys: ["⌘/Ctrl", "U"], description: "Subrayado" },
      { keys: ["⌘/Ctrl", "Shift", "X"], description: "Tachado" },
      { keys: ["⌘/Ctrl", "E"], description: "Código inline" },
      { keys: ["[[", "texto", "]]"], description: "Crear wikilink" },
    ],
  },
  {
    title: "Bloques",
    shortcuts: [
      { keys: ["#"], description: "Título H1" },
      { keys: ["##"], description: "Título H2" },
      { keys: ["###"], description: "Título H3" },
      { keys: ["-"], description: "Lista con viñetas" },
      { keys: ["1."], description: "Lista numerada" },
      { keys: [">"], description: "Cita" },
      { keys: ["```"], description: "Bloque de código" },
    ],
  },
  {
    title: "Acciones",
    shortcuts: [
      { keys: ["⌘/Ctrl", "N"], description: "Nueva página" },
      { keys: ["Esc"], description: "Cerrar panel / modal" },
    ],
  },
]

export function ShortcutsDialog() {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Cmd/Ctrl + ? to open shortcuts dialog
      if ((e.metaKey || e.ctrlKey) && e.key === "?") {
        e.preventDefault()
        setOpen((prev) => !prev)
      }
    }

    document.addEventListener("keydown", handleKeyDown)
    return () => document.removeEventListener("keydown", handleKeyDown)
  }, [])

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="sm:max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <IconKeyboard className="size-5" />
            Atajos de teclado
          </DialogTitle>
          <DialogDescription>
            Usa estos atajos para navegar y editar más rápido
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-6 sm:grid-cols-2">
          {SHORTCUT_CATEGORIES.map((category) => (
            <div key={category.title}>
              <h3 className="mb-3 text-sm font-medium text-foreground">
                {category.title}
              </h3>
              <div className="space-y-2">
                {category.shortcuts.map((shortcut, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-4 text-sm"
                  >
                    <span className="text-muted-foreground">
                      {shortcut.description}
                    </span>
                    <div className="flex items-center gap-1">
                      {shortcut.keys.map((key, keyIdx) => (
                        <span key={keyIdx}>
                          <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded border border-border bg-muted px-1.5 font-mono text-[10px] font-medium text-muted-foreground">
                            {key}
                          </kbd>
                          {keyIdx < shortcut.keys.length - 1 && (
                            <span className="mx-0.5 text-muted-foreground/50">+</span>
                          )}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-4 border-t border-border pt-4 text-center text-xs text-muted-foreground">
          Presiona <kbd className="rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px]">⌘/Ctrl + ?</kbd> para mostrar/ocultar este panel
        </div>
      </DialogContent>
    </Dialog>
  )
}

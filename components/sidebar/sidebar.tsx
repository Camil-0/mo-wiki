"use client"

import { Id } from "@/convex/_generated/dataModel"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState } from "react"
import {
  IconPlus,
  IconSettings,
  IconHome,
  IconLayoutKanban,
} from "@tabler/icons-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { SearchCommand } from "./search-command"
import { WorkspaceSwitcher } from "./workspace-switcher"
import { PageTree } from "./page-tree"
import { useMutation } from "convex/react"
import { api } from "@/convex/_generated/api"
import { toast } from "sonner"

interface SidebarProps {
  workspaceSlug: string
  workspaceId: Id<"workspaces">
  workspaceName: string
  workspaceIcon?: string
}

export function Sidebar({
  workspaceSlug,
  workspaceId,
  workspaceName,
  workspaceIcon,
}: SidebarProps) {
  const router = useRouter()
  const createPage = useMutation(api.pages.create)
  const createBoard = useMutation(api.scrum.createBoard)

  const [boardDialogOpen, setBoardDialogOpen] = useState(false)
  const [boardName, setBoardName] = useState("")
  const [isCreating, setIsCreating] = useState(false)

  const handleCreateBoard = async () => {
    if (!boardName.trim()) {
      toast.error("Por favor ingresa un nombre para el tablero")
      return
    }

    setIsCreating(true)
    try {
      // 1. Crear página contenedor (sin icon para que use el icono de Kanban)
      const { pageId, slug } = await createPage({
        workspaceId,
        title: boardName,
        content: "",
        tags: []
      })

      // 2. Crear tablero (this will mark the page as type "board")
      await createBoard({
        workspaceId,
        pageId,
        name: boardName,
      })

      // 3. Cerrar dialog y navegar
      setBoardDialogOpen(false)
      setBoardName("")
      toast.success("Tablero creado")
      router.push(`/${workspaceSlug}/${slug}`)
    } catch (error) {
      console.error("Error creating board:", error)
      toast.error("Error al crear el tablero")
    } finally {
      setIsCreating(false)
    }
  }

  return (
    <div className="flex h-full flex-col bg-sidebar-background">
      {/* Workspace Switcher */}
      <div className="flex h-14 shrink-0 items-center border-b px-2">
        <WorkspaceSwitcher />
      </div>

      {/* Inicio + Search in same row */}
      <div className="shrink-0 px-2 pt-2 pb-2 flex items-center gap-1">
        <Button
          variant="ghost"
          size="icon"
          className="size-9 shrink-0"
          asChild
          title="Inicio"
        >
          <Link href={`/${workspaceSlug}`}>
            <IconHome className="size-4" />
          </Link>
        </Button>
        <div className="flex-1">
          <SearchCommand workspaceSlug={workspaceSlug} workspaceId={workspaceId} />
        </div>
      </div>

      {/* Pages section with scroll */}
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="flex shrink-0 items-center justify-between px-4 py-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/70">
            Páginas
          </span>
          <div className="flex gap-1">
            {/* Create Board Dialog */}
            <Dialog open={boardDialogOpen} onOpenChange={setBoardDialogOpen}>
              <DialogTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-6 hover:bg-accent"
                  title="Nuevo tablero SCRUM"
                >
                  <IconLayoutKanban className="size-4" />
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-[425px]">
                <DialogHeader>
                  <DialogTitle className="flex items-center gap-2">
                    <IconLayoutKanban className="size-5" />
                    Nuevo Tablero SCRUM
                  </DialogTitle>
                  <DialogDescription>
                    Crea un nuevo tablero para gestionar tus tareas con columnas tipo Kanban.
                  </DialogDescription>
                </DialogHeader>
                <div className="grid gap-4 py-4">
                  <div className="grid gap-2">
                    <Label htmlFor="board-name">Nombre del tablero</Label>
                    <Input
                      id="board-name"
                      value={boardName}
                      onChange={(e) => setBoardName(e.target.value)}
                      placeholder="Ej: Sprint 1, Proyecto X, Tareas..."
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !isCreating) {
                          handleCreateBoard()
                        }
                      }}
                      autoFocus
                    />
                  </div>
                </div>
                <DialogFooter>
                  <Button
                    variant="outline"
                    onClick={() => setBoardDialogOpen(false)}
                    disabled={isCreating}
                  >
                    Cancelar
                  </Button>
                  <Button onClick={handleCreateBoard} disabled={isCreating}>
                    {isCreating ? "Creando..." : "Crear tablero"}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>

            <Button
              variant="ghost"
              size="icon"
              className="size-6 hover:bg-accent"
              onClick={() => router.push(`/${workspaceSlug}/new`)}
              title="Nueva página"
            >
              <IconPlus className="size-4" />
            </Button>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-2 sidebar-scroll">
          <PageTree workspaceId={workspaceId} />
        </div>
      </div>

      {/* Footer */}
      <div className="shrink-0 border-t p-2">
        <Button
          variant="ghost"
          className="h-9 w-full justify-start text-sm font-medium"
          asChild
        >
          <Link href={`/${workspaceSlug}/settings`}>
            <IconSettings className="mr-2 size-4" />
            Configuración
          </Link>
        </Button>
      </div>
    </div >
  )
}

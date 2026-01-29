"use client"

import { useCallback, useEffect, useState } from "react"
import { useRouter, useParams } from "next/navigation"
import { useQuery, useMutation } from "convex/react"
import { api } from "@/convex/_generated/api"
import { Id } from "@/convex/_generated/dataModel"
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command"
import {
  IconFile,
  IconPlus,
  IconSearch,
  IconSettings,
  IconHome,
  IconUsers,
  IconArchive,
} from "@tabler/icons-react"

interface CommandPaletteProps {
  workspaceId?: Id<"workspaces">
  workspaceSlug?: string
}

export function CommandPalette({ workspaceId, workspaceSlug }: CommandPaletteProps) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState("")
  const router = useRouter()
  const params = useParams()

  // Get pages for search (only if we have a workspace)
  const pages = useQuery(
    api.pages.list,
    workspaceId ? { workspaceId } : "skip"
  )

  // Create page mutation
  const createPage = useMutation(api.pages.create)

  // Handle keyboard shortcut
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        setOpen((open) => !open)
      }
    }

    document.addEventListener("keydown", down)
    return () => document.removeEventListener("keydown", down)
  }, [])

  const runCommand = useCallback((command: () => void) => {
    setOpen(false)
    command()
  }, [])

  const handleCreatePage = async () => {
    if (!workspaceId || !workspaceSlug) return

    try {
      const result = await createPage({
        workspaceId,
        title: search || "Nueva página",
      })
      router.push(`/${workspaceSlug}/${result.slug}`)
    } catch (error) {
      console.error("Error creating page:", error)
    }
  }

  // Filter pages based on search
  const filteredPages = pages?.filter((page) =>
    page.title.toLowerCase().includes(search.toLowerCase())
  ).slice(0, 10) || []

  return (
    <CommandDialog open={open} onOpenChange={setOpen}>
      <CommandInput
        placeholder="Buscar páginas o ejecutar comandos..."
        value={search}
        onValueChange={setSearch}
      />
      <CommandList>
        <CommandEmpty>
          <div className="flex flex-col items-center py-6">
            <p className="text-sm text-muted-foreground">
              No se encontraron resultados.
            </p>
            {workspaceId && search && (
              <button
                onClick={() => runCommand(handleCreatePage)}
                className="mt-2 text-sm text-primary hover:underline"
              >
                Crear página "{search}"
              </button>
            )}
          </div>
        </CommandEmpty>

        {/* Quick actions */}
        <CommandGroup heading="Acciones rápidas">
          {workspaceId && (
            <CommandItem
              onSelect={() => runCommand(handleCreatePage)}
            >
              <IconPlus className="mr-2 size-4" />
              <span>Nueva página{search ? `: "${search}"` : ""}</span>
            </CommandItem>
          )}
          {workspaceSlug && (
            <>
              <CommandItem
                onSelect={() =>
                  runCommand(() => router.push(`/${workspaceSlug}`))
                }
              >
                <IconHome className="mr-2 size-4" />
                <span>Ir al inicio del workspace</span>
              </CommandItem>
              <CommandItem
                onSelect={() =>
                  runCommand(() => router.push(`/${workspaceSlug}/search`))
                }
              >
                <IconSearch className="mr-2 size-4" />
                <span>Búsqueda avanzada</span>
              </CommandItem>
              <CommandItem
                onSelect={() =>
                  runCommand(() => router.push(`/${workspaceSlug}/trash`))
                }
              >
                <IconArchive className="mr-2 size-4" />
                <span>Ver papelera</span>
              </CommandItem>
              <CommandItem
                onSelect={() =>
                  runCommand(() => router.push(`/${workspaceSlug}/settings`))
                }
              >
                <IconSettings className="mr-2 size-4" />
                <span>Configuración del workspace</span>
              </CommandItem>
              <CommandItem
                onSelect={() =>
                  runCommand(() => router.push(`/${workspaceSlug}/members`))
                }
              >
                <IconUsers className="mr-2 size-4" />
                <span>Gestionar miembros</span>
              </CommandItem>
            </>
          )}
        </CommandGroup>

        {/* Pages */}
        {filteredPages.length > 0 && (
          <>
            <CommandSeparator />
            <CommandGroup heading="Páginas">
              {filteredPages.map((page) => (
                <CommandItem
                  key={page._id}
                  value={page.title}
                  onSelect={() =>
                    runCommand(() =>
                      router.push(`/${workspaceSlug}/${page.slug}`)
                    )
                  }
                >
                  <span className="mr-2">{page.icon || "📄"}</span>
                  <span>{page.title}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </>
        )}

        {/* Navigation */}
        <CommandSeparator />
        <CommandGroup heading="Navegación">
          <CommandItem
            onSelect={() => runCommand(() => router.push("/"))}
          >
            <IconHome className="mr-2 size-4" />
            <span>Todos los workspaces</span>
          </CommandItem>
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  )
}

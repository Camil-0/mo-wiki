"use client"

import { useState, useEffect, useCallback } from "react"
import { useQuery } from "convex/react"
import { api } from "@/convex/_generated/api"
import { Id } from "@/convex/_generated/dataModel"
import { useRouter } from "next/navigation"
import {
  IconSearch,
  IconFile,
  IconPlus,
  IconSparkles,
} from "@tabler/icons-react"
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command"
import { useDebounce } from "@/hooks/use-debounce"

interface SearchCommandProps {
  workspaceSlug: string
  workspaceId: Id<"workspaces">
}

export function SearchCommand({ workspaceSlug, workspaceId }: SearchCommandProps) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const debouncedQuery = useDebounce(query, 200)

  const results = useQuery(api.search.quickSearch, {
    workspaceId,
    query: debouncedQuery,
  })

  // Detect if user is on Mac
  const [isMac, setIsMac] = useState(true)

  useEffect(() => {
    setIsMac(navigator.userAgent.toUpperCase().indexOf('MAC') >= 0)
  }, [])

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

  const handleSelect = useCallback(
    (slug: string) => {
      setOpen(false)
      setQuery("")
      router.push(`/${workspaceSlug}/${slug}`)
    },
    [router, workspaceSlug]
  )

  const handleNewPage = useCallback(() => {
    setOpen(false)
    setQuery("")
    router.push(`/${workspaceSlug}/new`)
  }, [router, workspaceSlug])

  const handleSearch = useCallback(() => {
    setOpen(false)
    router.push(`/${workspaceSlug}/search?q=${encodeURIComponent(query)}`)
    setQuery("")
  }, [router, workspaceSlug, query])

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="flex w-full items-center gap-2 rounded-md border bg-background px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-accent"
      >
        <IconSearch className="size-4" />
        <span className="flex-1 text-left">Buscar...</span>
        <kbd className="pointer-events-none hidden select-none items-center gap-1 rounded border bg-muted px-1.5 font-mono text-xs font-medium opacity-100 sm:flex">
          <span className="text-xs">{isMac ? '⌘' : 'Ctrl'}</span>K
        </kbd>
      </button>

      <CommandDialog open={open} onOpenChange={setOpen}>
        <CommandInput
          placeholder="Buscar páginas en este workspace..."
          value={query}
          onValueChange={setQuery}
        />
        <CommandList>
          <CommandEmpty>
            {query ? (
              <div className="py-6 text-center text-sm">
                <p className="text-muted-foreground">No se encontraron resultados</p>
                <button
                  onClick={handleSearch}
                  className="mt-2 text-primary hover:underline"
                >
                  Buscar "{query}" en todo el contenido
                </button>
              </div>
            ) : (
              <p className="text-muted-foreground">Escribe para buscar...</p>
            )}
          </CommandEmpty>

          {results && results.length > 0 && (
            <CommandGroup heading="Páginas">
              {results.map((page) => (
                <CommandItem
                  key={page._id}
                  value={page.title}
                  onSelect={() => handleSelect(page.slug)}
                  className="cursor-pointer"
                >
                  <span className="mr-2">{page.icon || "📄"}</span>
                  <span>{page.title}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          )}

          <CommandSeparator />

          <CommandGroup heading="Acciones">
            <CommandItem onSelect={handleNewPage} className="cursor-pointer">
              <IconPlus className="mr-2 size-4" />
              <span>Nueva página</span>
            </CommandItem>
            {query && (
              <CommandItem onSelect={handleSearch} className="cursor-pointer">
                <IconSearch className="mr-2 size-4" />
                <span>Buscar "{query}" en contenido</span>
              </CommandItem>
            )}
          </CommandGroup>
        </CommandList>
      </CommandDialog>
    </>
  )
}

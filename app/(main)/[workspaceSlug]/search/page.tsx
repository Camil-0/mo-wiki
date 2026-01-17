"use client"

import { useState, useEffect } from "react"
import { useQuery } from "convex/react"
import { api } from "@/convex/_generated/api"
import { useParams, useSearchParams } from "next/navigation"
import Link from "next/link"
import { IconSearch, IconArrowLeft } from "@tabler/icons-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { useDebounce } from "@/hooks/use-debounce"

export default function SearchPage() {
  const params = useParams()
  const searchParams = useSearchParams()
  const workspaceSlug = params.workspaceSlug as string
  const initialQuery = searchParams.get("q") || ""

  const [query, setQuery] = useState(initialQuery)
  const debouncedQuery = useDebounce(query, 300)

  const workspace = useQuery(api.workspaces.getBySlug, { slug: workspaceSlug })
  const results = useQuery(
    api.search.searchPages,
    workspace && debouncedQuery
      ? { workspaceId: workspace._id, query: debouncedQuery }
      : "skip"
  )

  return (
    <div className="mx-auto max-w-4xl p-8">
      <Button variant="ghost" asChild className="mb-6">
        <Link href={`/${workspaceSlug}`}>
          <IconArrowLeft className="mr-2 size-4" />
          Volver
        </Link>
      </Button>

      <div className="mb-8">
        <h1 className="mb-4 text-3xl font-bold tracking-tight">Buscar</h1>
        <div className="relative">
          <IconSearch className="absolute left-3 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Buscar en todas las páginas..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="pl-10"
            autoFocus
          />
        </div>
      </div>

      {!debouncedQuery ? (
        <div className="py-12 text-center text-muted-foreground">
          <IconSearch className="mx-auto mb-4 size-12 opacity-50" />
          <p>Escribe algo para buscar en el contenido de las páginas</p>
        </div>
      ) : results === undefined ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
      ) : results.length === 0 ? (
        <div className="py-12 text-center text-muted-foreground">
          <p>No se encontraron resultados para "{debouncedQuery}"</p>
        </div>
      ) : (
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            {results.length} resultado{results.length !== 1 ? "s" : ""} para "{debouncedQuery}"
          </p>
          {results.map((result) => (
            <Link key={result._id} href={`/${workspaceSlug}/${result.slug}`}>
              <Card className="cursor-pointer transition-colors hover:border-primary/50 hover:bg-accent/50">
                <CardHeader>
                  <div className="flex items-start gap-3">
                    <span className="text-2xl">{result.icon || "📄"}</span>
                    <div className="flex-1 overflow-hidden">
                      <CardTitle className="text-lg">{result.title}</CardTitle>
                      {result.snippet && (
                        <CardDescription className="mt-1 line-clamp-2 text-sm">
                          {result.snippet}
                        </CardDescription>
                      )}
                    </div>
                  </div>
                </CardHeader>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}

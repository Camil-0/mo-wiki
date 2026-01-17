"use client"

import { useQuery } from "convex/react"
import { api } from "@/convex/_generated/api"
import { useParams } from "next/navigation"
import Link from "next/link"
import { formatDistanceToNow } from "date-fns"
import { es } from "date-fns/locale"
import { IconPlus, IconClock, IconFile } from "@tabler/icons-react"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { ShareDialog } from "@/components/workspace/share-dialog"

export default function WorkspaceDashboard() {
  const params = useParams()
  const workspaceSlug = params.workspaceSlug as string

  const workspace = useQuery(api.workspaces.getBySlug, { slug: workspaceSlug })
  const recentPages = useQuery(
    api.pages.listRecent,
    workspace ? { workspaceId: workspace._id, limit: 10 } : "skip"
  )

  if (!workspace) {
    return (
      <div className="mx-auto max-w-4xl p-8">
        <Skeleton className="mb-2 h-10 w-64" />
        <Skeleton className="mb-8 h-4 w-48" />
        <div className="grid gap-4 sm:grid-cols-2">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-4xl p-8">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            {workspace.icon} {workspace.name}
          </h1>
          <p className="text-muted-foreground">
            Bienvenido a tu espacio de trabajo
          </p>
        </div>
        <div className="flex items-center gap-3">
          <ShareDialog
            workspaceId={workspace._id}
            label="Compartir"
            buttonVariant="outline"
          />
          <Button asChild>
            <Link href={`/${workspaceSlug}/new`}>
              <IconPlus className="mr-2 size-4" />
              Nueva Página
            </Link>
          </Button>
        </div>
      </div>

      <section>
        <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold">
          <IconClock className="size-5" />
          Páginas Recientes
        </h2>

        {recentPages === undefined ? (
          <div className="grid gap-4 sm:grid-cols-2">
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-24" />
            ))}
          </div>
        ) : recentPages.length === 0 ? (
          <Card className="border-dashed">
            <CardHeader className="text-center">
              <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-full bg-primary/10">
                <IconFile className="size-6 text-primary" />
              </div>
              <CardTitle>No hay páginas</CardTitle>
              <CardDescription>
                Crea tu primera página para comenzar
              </CardDescription>
              <Button asChild className="mt-4">
                <Link href={`/${workspaceSlug}/new`}>
                  <IconPlus className="mr-2 size-4" />
                  Crear Página
                </Link>
              </Button>
            </CardHeader>
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {recentPages.map((page) => (
              <Link key={page._id} href={`/${workspaceSlug}/${page.slug}`}>
                <Card className="cursor-pointer transition-colors hover:border-primary/50 hover:bg-accent/50">
                  <CardHeader className="pb-2">
                    <div className="flex items-start gap-3">
                      <span className="text-2xl">{page.icon || "📄"}</span>
                      <div className="flex-1 overflow-hidden">
                        <CardTitle className="truncate text-base">
                          {page.title}
                        </CardTitle>
                        <CardDescription className="text-xs">
                          Editado{" "}
                          {formatDistanceToNow(page.updatedAt, {
                            addSuffix: true,
                            locale: es,
                          })}
                        </CardDescription>
                      </div>
                    </div>
                  </CardHeader>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}

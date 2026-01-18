"use client"

import { useState } from "react"
import { useQuery } from "convex/react"
import { api } from "@/convex/_generated/api"
import { useParams } from "next/navigation"
import Link from "next/link"
import { formatDistanceToNow } from "date-fns"
import { es } from "date-fns/locale"
import {
  IconPlus,
  IconClock,
  IconFile,
  IconStar,
  IconChevronRight,
  IconUser,
  IconUsers,
  IconLayoutKanban,
} from "@tabler/icons-react"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { ShareDialog } from "@/components/workspace/share-dialog"
import { cn } from "@/lib/utils"

export default function WorkspaceDashboard() {
  const params = useParams()
  const workspaceSlug = params.workspaceSlug as string

  const workspace = useQuery(api.workspaces.getBySlug, { slug: workspaceSlug })
  const favorites = useQuery(
    api.favorites.list,
    workspace ? { workspaceId: workspace._id } : "skip"
  )
  const recentByMe = useQuery(
    api.pages.listRecentByMe,
    workspace ? { workspaceId: workspace._id, limit: 2 } : "skip"
  )
  const recentByOthers = useQuery(
    api.pages.listRecentByOthers,
    workspace ? { workspaceId: workspace._id, limit: 2 } : "skip"
  )

  const [showAllFavorites, setShowAllFavorites] = useState(false)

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

  const displayedFavorites = showAllFavorites
    ? favorites
    : favorites?.slice(0, 4)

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

      {/* Favorites Section */}
      {favorites && favorites.length > 0 && (
        <section className="mb-8">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-lg font-semibold">
              <IconStar className="size-5 text-yellow-500" />
              Favoritos
            </h2>
            {favorites.length > 4 && (
              <Button
                variant="ghost"
                size="sm"
                className="text-muted-foreground"
                onClick={() => setShowAllFavorites(!showAllFavorites)}
              >
                {showAllFavorites ? "Ver menos" : `Ver todos (${favorites.length})`}
                <IconChevronRight
                  className={cn(
                    "ml-1 size-4 transition-transform",
                    showAllFavorites && "rotate-90"
                  )}
                />
              </Button>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {displayedFavorites?.filter(Boolean).map((fav) => (
              <Link key={fav!._id} href={`/${workspaceSlug}/${fav!.page.slug}`}>
                <Card className="cursor-pointer transition-all hover:border-yellow-500/50 hover:bg-yellow-50/50 dark:hover:bg-yellow-950/20">
                  <CardHeader className="p-4">
                    <div className="flex items-center gap-2">
                      {fav!.page.icon ? (
                        <span className="text-xl">{fav!.page.icon}</span>
                      ) : fav!.page.type === "board" ? (
                        <IconLayoutKanban className="size-5 text-primary" />
                      ) : (
                        <IconFile className="size-5 text-muted-foreground" />
                      )}
                      <CardTitle className="truncate text-sm font-medium">
                        {fav!.page.title}
                      </CardTitle>
                    </div>
                  </CardHeader>
                </Card>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Recent Pages Section */}
      <section className="space-y-6">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <IconClock className="size-5" />
          Actividad Reciente
        </h2>

        <div className="grid gap-6 md:grid-cols-2">
          {/* My Recent */}
          <div>
            <h3 className="mb-3 flex items-center gap-2 text-sm font-medium text-muted-foreground">
              <IconUser className="size-4" />
              Mis cambios recientes
            </h3>
            {recentByMe === undefined ? (
              <div className="space-y-3">
                <Skeleton className="h-20" />
                <Skeleton className="h-20" />
              </div>
            ) : recentByMe.length === 0 ? (
              <Card className="border-dashed">
                <CardContent className="py-6 text-center text-sm text-muted-foreground">
                  No has editado páginas aún
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-3">
                {recentByMe.map((page) => (
                  <Link key={page._id} href={`/${workspaceSlug}/${page.slug}`}>
                    <Card className="cursor-pointer transition-colors hover:border-primary/50 hover:bg-accent/50">
                      <CardHeader className="p-4">
                        <div className="flex items-start gap-3">
                          {page.icon ? (
                            <span className="text-xl">{page.icon}</span>
                          ) : page.type === "board" ? (
                            <IconLayoutKanban className="size-5 text-primary" />
                          ) : (
                            <IconFile className="size-5 text-muted-foreground" />
                          )}
                          <div className="flex-1 overflow-hidden">
                            <CardTitle className="truncate text-sm">
                              {page.title}
                            </CardTitle>
                            <CardDescription className="text-xs">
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
          </div>

          {/* Others' Recent */}
          <div>
            <h3 className="mb-3 flex items-center gap-2 text-sm font-medium text-muted-foreground">
              <IconUsers className="size-4" />
              Cambios del equipo
            </h3>
            {recentByOthers === undefined ? (
              <div className="space-y-3">
                <Skeleton className="h-20" />
                <Skeleton className="h-20" />
              </div>
            ) : recentByOthers.length === 0 ? (
              <Card className="border-dashed">
                <CardContent className="py-6 text-center text-sm text-muted-foreground">
                  No hay cambios de otros miembros
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-3">
                {recentByOthers.map((page) => (
                  <Link key={page._id} href={`/${workspaceSlug}/${page.slug}`}>
                    <Card className="cursor-pointer transition-colors hover:border-primary/50 hover:bg-accent/50">
                      <CardHeader className="p-4">
                        <div className="flex items-start gap-3">
                          {page.icon ? (
                            <span className="text-xl">{page.icon}</span>
                          ) : page.type === "board" ? (
                            <IconLayoutKanban className="size-5 text-primary" />
                          ) : (
                            <IconFile className="size-5 text-muted-foreground" />
                          )}
                          <div className="flex-1 overflow-hidden">
                            <CardTitle className="truncate text-sm">
                              {page.title}
                            </CardTitle>
                            <CardDescription className="flex items-center gap-1.5 text-xs">
                              <Avatar className="size-4">
                                <AvatarImage src={page.updatedByAvatar} />
                                <AvatarFallback className="text-[8px]">
                                  {page.updatedByName?.[0] || "?"}
                                </AvatarFallback>
                              </Avatar>
                              <span className="truncate">{page.updatedByName}</span>
                              <span className="text-muted-foreground/60">•</span>
                              <span className="shrink-0 text-muted-foreground">
                                {formatDistanceToNow(page.updatedAt, {
                                  addSuffix: true,
                                  locale: es,
                                })}
                              </span>
                            </CardDescription>
                          </div>
                        </div>
                      </CardHeader>
                    </Card>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  )
}

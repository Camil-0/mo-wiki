"use client"

import { useQuery } from "convex/react"
import { api } from "@/convex/_generated/api"
import { Id } from "@/convex/_generated/dataModel"
import Link from "next/link"
import { IconLink, IconFile } from "@tabler/icons-react"
import { Skeleton } from "@/components/ui/skeleton"

interface BacklinksPanelProps {
  pageId: Id<"pages">
  workspaceSlug: string
}

export function BacklinksPanel({ pageId, workspaceSlug }: BacklinksPanelProps) {
  const backlinks = useQuery(api.pages.getBacklinks, { pageId })

  if (backlinks === undefined) {
    return (
      <div className="space-y-2">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-8" />
        <Skeleton className="h-8" />
      </div>
    )
  }

  return (
    <div>
      <h3 className="mb-3 flex items-center gap-2 text-sm font-medium text-muted-foreground">
        <IconLink className="size-4" />
        Backlinks
        {backlinks.length > 0 && (
          <span className="rounded-full bg-muted px-2 py-0.5 text-xs">
            {backlinks.length}
          </span>
        )}
      </h3>

      {backlinks.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No hay páginas que enlacen aquí
        </p>
      ) : (
        <div className="space-y-1">
          {backlinks.map((backlink) => (
            <Link
              key={backlink!._id}
              href={`/${workspaceSlug}/${backlink!.slug}`}
              className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm transition-colors hover:bg-accent"
            >
              <span>{backlink!.icon || "📄"}</span>
              <span className="truncate">{backlink!.title}</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}

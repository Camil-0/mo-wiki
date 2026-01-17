"use client"

import Link from "next/link"
import { useQuery } from "convex/react"
import { api } from "@/convex/_generated/api"
import { Id } from "@/convex/_generated/dataModel"
import { IconChevronRight, IconHome } from "@tabler/icons-react"
import { cn } from "@/lib/utils"

interface BreadcrumbsProps {
  workspaceSlug: string
  workspaceName: string
  workspaceIcon?: string
  pageId?: Id<"pages">
  currentTitle?: string
  currentIcon?: string
  className?: string
}

export function Breadcrumbs({
  workspaceSlug,
  workspaceName,
  workspaceIcon,
  pageId,
  currentTitle,
  currentIcon,
  className,
}: BreadcrumbsProps) {
  const ancestors = useQuery(
    api.pages.getAncestors,
    pageId ? { pageId } : "skip"
  )

  return (
    <nav
      aria-label="Breadcrumb"
      className={cn(
        "flex items-center gap-1 text-sm text-muted-foreground overflow-x-auto",
        className
      )}
    >
      {/* Workspace root */}
      <Link
        href={`/${workspaceSlug}`}
        className="flex items-center gap-1 hover:text-foreground transition-colors shrink-0"
      >
        {workspaceIcon ? (
          <span className="text-base">{workspaceIcon}</span>
        ) : (
          <IconHome className="size-4" />
        )}
        <span className="hidden sm:inline">{workspaceName}</span>
      </Link>

      {/* Ancestors */}
      {ancestors?.map((ancestor) => (
        <div key={ancestor._id} className="flex items-center gap-1 shrink-0">
          <IconChevronRight className="size-3 text-muted-foreground/50" />
          <Link
            href={`/${workspaceSlug}/${ancestor.slug}`}
            className="flex items-center gap-1 hover:text-foreground transition-colors max-w-[120px] truncate"
          >
            {ancestor.icon && <span className="text-sm">{ancestor.icon}</span>}
            <span className="truncate">{ancestor.title}</span>
          </Link>
        </div>
      ))}

      {/* Current page */}
      {currentTitle && (
        <div className="flex items-center gap-1 shrink-0">
          <IconChevronRight className="size-3 text-muted-foreground/50" />
          <span className="flex items-center gap-1 text-foreground font-medium max-w-[150px] truncate">
            {currentIcon && <span className="text-sm">{currentIcon}</span>}
            <span className="truncate">{currentTitle}</span>
          </span>
        </div>
      )}
    </nav>
  )
}

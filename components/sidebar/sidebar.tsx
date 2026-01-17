"use client"

import { Id } from "@/convex/_generated/dataModel"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  IconPlus,
  IconSettings,
  IconHome,
} from "@tabler/icons-react"
import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import { SearchCommand } from "./search-command"
import { WorkspaceSwitcher } from "./workspace-switcher"
import { PageTree } from "./page-tree"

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

  return (
    <div className="flex h-full flex-col bg-sidebar-background">
      {/* Workspace Switcher */}
      <div className="flex h-14 shrink-0 items-center border-b px-2">
        <WorkspaceSwitcher />
      </div>

      {/* Navigation - Inicio button */}
      <div className="shrink-0 px-2 pt-2 pb-1">
        <Button
          variant="ghost"
          className="h-9 w-full justify-start text-sm"
          asChild
        >
          <Link href={`/${workspaceSlug}`}>
            <IconHome className="mr-2 size-4" />
            Inicio
          </Link>
        </Button>
      </div>

      {/* Search */}
      <div className="shrink-0 px-2 pb-2">
        <SearchCommand workspaceSlug={workspaceSlug} workspaceId={workspaceId} />
      </div>

      {/* Pages section with scroll */}
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="flex shrink-0 items-center justify-between px-4 py-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/70">
            Páginas
          </span>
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
    </div>
  )
}

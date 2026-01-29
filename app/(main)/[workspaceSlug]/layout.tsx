"use client"

import { useState } from "react"
import { useQuery } from "convex/react"
import { api } from "@/convex/_generated/api"
import { useParams, useRouter } from "next/navigation"
import { useEffect } from "react"
import { IconSparkles, IconX, IconMenu2 } from "@tabler/icons-react"
import { Sidebar } from "@/components/sidebar/sidebar"
import { AIChatPanel } from "@/components/ai/ai-chat-panel"
import { Button } from "@/components/ui/button"
import { LoadingSkeleton, ShortcutsDialog } from "@/components/shared"
import { CommandPalette } from "@/components/command-palette"
import { OfflineIndicator } from "@/components/offline-indicator"
import { cn } from "@/lib/utils"

export default function WorkspaceLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const params = useParams()
  const router = useRouter()
  const workspaceSlug = params.workspaceSlug as string
  const [showAIPanel, setShowAIPanel] = useState(false)
  const [showMobileSidebar, setShowMobileSidebar] = useState(false)

  const workspace = useQuery(api.workspaces.getBySlug, { slug: workspaceSlug })

  // Redirect if workspace not found or not a member
  useEffect(() => {
    if (workspace === null) {
      router.push("/")
    }
  }, [workspace, router])

  // Close mobile sidebar on route change
  useEffect(() => {
    setShowMobileSidebar(false)
  }, [params])

  if (workspace === undefined) {
    return (
      <div className="flex h-full">
        {/* Desktop sidebar skeleton */}
        <aside className="hidden h-full w-60 flex-col border-r bg-card lg:flex lg:w-64">
          <div className="flex h-14 items-center gap-2 border-b px-4">
            <div className="size-6 animate-pulse rounded bg-muted" />
            <div className="h-4 flex-1 animate-pulse rounded bg-muted" />
          </div>
          <div className="flex-1 p-2">
            <LoadingSkeleton variant="sidebar" />
          </div>
        </aside>
        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <LoadingSkeleton variant="page-content" />
        </main>
      </div>
    )
  }

  if (workspace === null) {
    return null
  }

  return (
    <div className="flex h-full overflow-hidden">
      {/* Mobile menu button */}
      <Button
        variant="ghost"
        size="icon"
        className="fixed left-4 top-[1rem] z-40 lg:hidden"
        onClick={() => setShowMobileSidebar(true)}
      >
        <IconMenu2 className="size-5" />
      </Button>

      {/* Mobile sidebar overlay */}
      {showMobileSidebar && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={() => setShowMobileSidebar(false)}
        />
      )}

      {/* Sidebar - height matches content area */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 w-64 transform border-r bg-card transition-transform duration-200 ease-in-out lg:relative lg:translate-x-0 lg:z-0",
          "lg:h-full h-full top-0",
          showMobileSidebar ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        )}
      >
        {/* Mobile close button */}
        <Button
          variant="ghost"
          size="icon"
          className="absolute right-2 top-2 z-10 lg:hidden"
          onClick={() => setShowMobileSidebar(false)}
        >
          <IconX className="size-4" />
        </Button>
        <Sidebar
          workspaceSlug={workspaceSlug}
          workspaceId={workspace._id}
          workspaceName={workspace.name}
          workspaceIcon={workspace.icon}
        />
      </aside>

      {/* Main content - fill remaining space, allow scroll */}
      <main className="flex-1 overflow-auto flex flex-col">
        {children}
      </main>

      {/* AI Panel Toggle Button */}
      {!showAIPanel && (
        <Button
          onClick={() => setShowAIPanel(true)}
          className="fixed bottom-4 right-4 z-30 size-11 rounded-full shadow-lg sm:bottom-6 sm:right-6 sm:size-12"
          size="icon"
          title="Abrir asistente AI"
        >
          <IconSparkles className="size-5" />
        </Button>
      )}

      {/* AI Chat Panel */}
      {showAIPanel && (
        <>
          {/* Mobile overlay */}
          <div
            className="fixed inset-0 z-40 bg-black/50 lg:hidden"
            onClick={() => setShowAIPanel(false)}
          />
          <aside
            className={cn(
              "fixed inset-y-0 right-0 z-50 w-full border-l bg-card sm:w-80 lg:relative lg:w-80",
              "top-14 h-[calc(100vh-3.5rem)] lg:top-0 lg:h-full"
            )}
          >
            <div className="relative h-full">
              <Button
                variant="ghost"
                size="icon"
                className="absolute right-2 top-2 z-10 size-8"
                onClick={() => setShowAIPanel(false)}
              >
                <IconX className="size-4" />
              </Button>
              <AIChatPanel workspaceId={workspace._id} />
            </div>
          </aside>
        </>
      )}

      {/* Keyboard shortcuts dialog (Ctrl+?) */}
      <ShortcutsDialog />

      {/* Command Palette (Cmd+K) */}
      <CommandPalette
        workspaceId={workspace._id}
        workspaceSlug={workspaceSlug}
      />

      {/* Offline indicator */}
      <OfflineIndicator />
    </div>
  )
}

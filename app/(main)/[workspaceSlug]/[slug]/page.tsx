"use client"

import { useQuery } from "convex/react"
import { api } from "@/convex/_generated/api"
import { useParams, useRouter } from "next/navigation"
import { useEffect, useRef, useCallback, useState } from "react"
import { PageHeader } from "@/components/page/page-header"
import { TiptapEditor, TiptapEditorRef } from "@/components/editor/tiptap-editor"
import { ShareDialog } from "@/components/workspace/share-dialog"
import { ActiveViewers } from "@/components/page/active-viewers"
import { Breadcrumbs } from "@/components/page/breadcrumbs"
import { LoadingSkeleton, PageContainer } from "@/components/shared"
import { titleToSlug } from "@/lib/wikilink-parser"
import { usePresence } from "@/hooks/use-presence"
import { usePageTitle } from "@/contexts/page-title-context"
import { IconStar, IconPencil } from "@tabler/icons-react"
import { Button } from "@/components/ui/button"
import { ScrumBoard } from "@/components/scrum/scrum-board"

export default function PageView() {
  const params = useParams()
  const router = useRouter()
  const workspaceSlug = params.workspaceSlug as string
  const pageSlug = params.slug as string
  const { setPageInfo } = usePageTitle()

  const workspace = useQuery(api.workspaces.getBySlug, { slug: workspaceSlug })
  const page = useQuery(
    api.pages.getBySlug,
    workspace
      ? { workspaceId: workspace._id, slug: pageSlug }
      : "skip"
  )

  // Capture initial content once to prevent visual reversion during saves
  // The collab system is the source of truth during editing, not the query
  const [capturedInitialContent, setCapturedInitialContent] = useState<string | Record<string, unknown> | null>(null)

  // Check if this page has an associated SCRUM board
  const scrumBoard = useQuery(
    api.scrum.getBoardByPage,
    page ? { pageId: page._id } : "skip"
  )

  // Capture initial content once when page first loads
  useEffect(() => {
    if (page && capturedInitialContent === null) {
      try {
        const parsed = page.content ? JSON.parse(page.content) : ""
        setCapturedInitialContent(parsed)
      } catch {
        setCapturedInitialContent(page.content || "")
      }
    }
  }, [page, capturedInitialContent])

  // Reset captured content when navigating to a different page
  useEffect(() => {
    setCapturedInitialContent(null)
  }, [pageSlug])

  // Update header with page title
  useEffect(() => {
    if (page) {
      const isBoard = !!scrumBoard || page.type === "board"
      setPageInfo(page.title, page.icon, isBoard ? "board" : "page")
    }
    return () => {
      setPageInfo("", undefined, "page")
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- Only update on specific field changes
  }, [page?.title, page?.icon, page?.type, scrumBoard, setPageInfo])

  // Real-time presence tracking
  const { viewers } = usePresence({
    pageId: page?._id,
    enabled: !!page,
  })

  const editorRef = useRef<TiptapEditorRef | null>(null)

  /* 
   * External update detection is disabled in favor of real-time collaboration.
   * content updates are handled by the TiptapEditor's internal collaboration hook.
   */
  /*
  // Detect external content changes (from other users)
  useEffect(() => {
    if (!page) return
    const currentContent = page.content
    // ... logic removed ...
  }, [page?.content, page?.updatedBy])
  */

  // Handle page not found
  useEffect(() => {
    if (page === null) {
      router.push(`/${workspaceSlug}`)
    }
  }, [page, router, workspaceSlug])

  // handleSave is kept for interface compatibility but is a no-op in collab mode
  // Content persistence is handled by the collab system (steps + snapshots)
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const handleSave = useCallback(async (_content: string) => {
    // No-op: Real-time collab handles persistence via steps and snapshots
  }, [])

  const handleWikiLinkClick = useCallback(async (title: string) => {
    if (!workspace) return
    const targetSlug = titleToSlug(title)
    router.push(`/${workspaceSlug}/${targetSlug}`)
  }, [workspace, workspaceSlug, router])

  if (!workspace || page === undefined) {
    return (
      <PageContainer>
        <LoadingSkeleton variant="page-content" />
      </PageContainer>
    )
  }

  if (page === null) {
    return null
  }

  // If this page has a SCRUM board, render the board instead of the editor
  if (scrumBoard) {
    return (
      <div className="flex h-full flex-col overflow-hidden">
        <ScrumBoard boardId={scrumBoard._id} />
      </div>
    )
  }

  const canEdit = workspace.role === "owner" || workspace.role === "editor"

  // Use captured content if available, otherwise fall back to fresh parse
  // This prevents visual reversion when the query updates after save
  const editorContent = capturedInitialContent !== null
    ? capturedInitialContent
    : (() => {
        try {
          return page.content ? JSON.parse(page.content) : ""
        } catch {
          return page.content || ""
        }
      })()

  return (
    <PageContainer>
      {/* Breadcrumb navigation */}
      <div className="mb-4 flex items-center justify-between gap-4">
        <Breadcrumbs
          workspaceSlug={workspaceSlug}
          workspaceName={workspace.name}
          workspaceIcon={workspace.icon}
          pageId={page._id}
          currentTitle={page.title}
          currentIcon={page.icon}
        />

        {/* Presence indicator and Share actions */}
        <div className="flex items-center gap-1 sm:gap-2">
          {viewers.length > 0 && <ActiveViewers viewers={viewers} />}

          <div className="flex items-center bg-muted/30 rounded-lg p-1 border border-border/50 gap-0.5 sm:gap-1">
            <Button
              variant="ghost"
              size="sm"
              className="h-8 px-2 text-muted-foreground hover:text-foreground gap-2"
              title="Añadir a favoritos"
            >
              <IconStar className="size-4" />
              <span className="hidden md:inline text-xs font-medium">Favorito</span>
            </Button>

            <Button
              variant="ghost"
              size="sm"
              className="h-8 px-2 text-muted-foreground hover:text-foreground gap-2"
              title="Editar título"
              onClick={() => {
                // Focus the title in PageHeader
                const titleHeading = document.querySelector('h1.cursor-text') as HTMLElement
                if (titleHeading) titleHeading.click()
              }}
            >
              <IconPencil className="size-4" />
              <span className="hidden md:inline text-xs font-medium">Editar</span>
            </Button>

            <ShareDialog
              workspaceId={workspace._id}
              buttonVariant="ghost"
              buttonSize="sm"
              buttonClassName="h-8 px-2 text-muted-foreground hover:text-foreground gap-2"
              showText={false}
              label="Invitar"
            />
          </div>
        </div>
      </div>

      <PageHeader
        pageId={page._id}
        title={page.title}
        icon={page.icon}
        coverImage={page.coverImage}
        editable={canEdit}
      />

      <TiptapEditor
        key={page._id}
        workspaceId={workspace._id}
        pageId={page._id}
        content={editorContent}
        onSave={handleSave}
        onWikiLinkClick={handleWikiLinkClick}
        editable={canEdit}
        ref={editorRef}
      />
    </PageContainer>
  )
}

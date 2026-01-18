"use client"

import { useQuery, useMutation } from "convex/react"
import { api } from "@/convex/_generated/api"
import { useParams, useRouter } from "next/navigation"
import { useEffect, useRef, useState, useCallback } from "react"
import { PageHeader } from "@/components/page/page-header"
import { TiptapEditor, TiptapEditorRef } from "@/components/editor/tiptap-editor"
import { ShareDialog } from "@/components/workspace/share-dialog"
import { ActiveViewers } from "@/components/page/active-viewers"
import { Breadcrumbs } from "@/components/page/breadcrumbs"
import { LoadingSkeleton, PageContainer } from "@/components/shared"
import { titleToSlug } from "@/lib/wikilink-parser"
import { usePresence } from "@/hooks/use-presence"
import { usePageTitle } from "@/contexts/page-title-context"
import { toast } from "sonner"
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

  // Check if this page has an associated SCRUM board
  const scrumBoard = useQuery(
    api.scrum.getBoardByPage,
    page ? { pageId: page._id } : "skip"
  )

  const updatePage = useMutation(api.pages.update)

  // Update header with page title
  useEffect(() => {
    if (page) {
      const isBoard = !!scrumBoard || page.type === "board"
      setPageInfo(page.title, page.icon, isBoard ? "board" : "page")
    }
    return () => {
      setPageInfo("", undefined, "page")
    }
  }, [page?.title, page?.icon, page?.type, scrumBoard, setPageInfo])

  // Real-time presence tracking
  const { viewers } = usePresence({
    pageId: page?._id,
    enabled: !!page,
  })

  // Track last known content version to detect external changes
  const lastKnownContent = useRef<string | null>(null)
  const [externalUpdate, setExternalUpdate] = useState(false)
  const editorRef = useRef<TiptapEditorRef | null>(null)
  const isUserEditing = useRef(false)
  const editingTimeout = useRef<NodeJS.Timeout | null>(null)

  // Mark user as editing when they type
  const markAsEditing = useCallback(() => {
    isUserEditing.current = true
    if (editingTimeout.current) {
      clearTimeout(editingTimeout.current)
    }
    // User is "done editing" after 3 seconds of inactivity
    editingTimeout.current = setTimeout(() => {
      isUserEditing.current = false
    }, 3000)
  }, [])

  // Detect external content changes (from other users)
  useEffect(() => {
    if (!page) return

    const currentContent = page.content

    // Skip first load
    if (lastKnownContent.current === null) {
      lastKnownContent.current = currentContent
      return
    }

    // If content changed and we didn't cause it
    if (currentContent !== lastKnownContent.current) {
      lastKnownContent.current = currentContent

      // If user is not actively editing, apply changes automatically
      if (!isUserEditing.current && editorRef.current) {
        try {
          const newContent = currentContent ? JSON.parse(currentContent) : ""
          editorRef.current.setContent(newContent)
          toast.success("Contenido sincronizado", {
            description: "La página fue actualizada por otro usuario",
            duration: 3000,
          })
        } catch {
          editorRef.current.setContent(currentContent || "")
        }
        setExternalUpdate(false)
      } else {
        // User is editing, show warning but don't overwrite their changes
        setExternalUpdate(true)
        toast.info("Cambios detectados", {
          description: "Hay nuevos cambios. Se aplicarán cuando termines de editar.",
          action: {
            label: "Aplicar ahora",
            onClick: () => {
              if (editorRef.current) {
                try {
                  const newContent = currentContent ? JSON.parse(currentContent) : ""
                  editorRef.current.setContent(newContent)
                } catch {
                  editorRef.current.setContent(currentContent || "")
                }
              }
              setExternalUpdate(false)
            },
          },
          duration: 10000,
        })
      }
    }
  }, [page?.content, page?.updatedBy])

  // Handle page not found
  useEffect(() => {
    if (page === null) {
      router.push(`/${workspaceSlug}`)
    }
  }, [page, router, workspaceSlug])

  const handleSave = useCallback(async (content: string) => {
    if (!page) return
    // Update our known content before saving
    lastKnownContent.current = content
    setExternalUpdate(false)
    await updatePage({ pageId: page._id, content })
  }, [page, updatePage])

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

  // Parse content (stored as JSON string)
  let initialContent: any = ""
  try {
    initialContent = page.content ? JSON.parse(page.content) : ""
  } catch {
    initialContent = page.content || ""
  }

  const canEdit = workspace.role === "owner" || workspace.role === "editor"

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

      {/* External update warning */}
      {externalUpdate && (
        <div className="mb-4 rounded-lg border border-amber-500/50 bg-amber-500/10 px-4 py-3 text-sm">
          <p className="font-medium text-amber-500">Cambios detectados</p>
          <p className="text-muted-foreground">
            Otro usuario ha modificado esta página. Tus cambios pueden sobrescribir los suyos.
          </p>
        </div>
      )}

      <PageHeader
        pageId={page._id}
        title={page.title}
        icon={page.icon}
        coverImage={page.coverImage}
        editable={canEdit}
      />

      <TiptapEditor
        workspaceId={workspace._id}
        content={initialContent}
        onSave={handleSave}
        onWikiLinkClick={handleWikiLinkClick}
        onTyping={markAsEditing}
        editable={canEdit}
        ref={editorRef}
      />
    </PageContainer>
  )
}

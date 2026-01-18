"use client"

import { useEditor, EditorContent, Extension } from "@tiptap/react"
import StarterKit from "@tiptap/starter-kit"
import Placeholder from "@tiptap/extension-placeholder"
import Link from "@tiptap/extension-link"
import Typography from "@tiptap/extension-typography"
import { WikiLink } from "./wikilink-extension"
import { AutoCloseBrackets } from "./auto-close-brackets"
import { Toolbar } from "./toolbar"
import { useDebouncedCallback } from "@/hooks/use-debounce"
import { forwardRef, useCallback, useEffect, useImperativeHandle, useState, useMemo } from "react"
import { IconCloud, IconCloudCheck, IconLoader2 } from "@tabler/icons-react"
import { cn } from "@/lib/utils"
import { Id } from "@/convex/_generated/dataModel"
import { WikiLinkSuggestion } from "./wikilink-suggestion"

import { useConvexCollab } from "./use-convex-collab"
import { collab } from "@tiptap/pm/collab"
import { useQuery, useMutation } from "convex/react"
import { api } from "@/convex/_generated/api"

type SaveStatus = "idle" | "saving" | "saved" | "error"

// Wrap ProseMirror Collab plugin in a Tiptap Extension
const CollabExtension = Extension.create<{ version: number; clientID: string | number }>({
  name: 'collab',
  addProseMirrorPlugins() {
    return [collab({ version: this.options.version, clientID: this.options.clientID })]
  }
})

interface TiptapEditorProps {
  workspaceId: Id<"workspaces">
  pageId?: Id<"pages">
  content: any
  onSave: (content: string) => Promise<void>
  onWikiLinkClick: (title: string) => void
  onTyping?: () => void
  placeholder?: string
  editable?: boolean
}

export interface TiptapEditorRef {
  setContent: (content: any) => void
  getContent: () => any
}

export const TiptapEditor = forwardRef<TiptapEditorRef, TiptapEditorProps>(
  function TiptapEditor(
    {
      workspaceId,
      pageId,
      content,
      onSave,
      onWikiLinkClick,
      onTyping,
      placeholder = "Escribe algo o usa [[ para crear un wikilink...",
      editable = true,
    },
    ref
  ) {
    const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle")
    const [showSuggestion, setShowSuggestion] = useState(false)
    const [suggestionQuery, setSuggestionQuery] = useState("")
    const [suggestionPosition, setSuggestionPosition] = useState({ top: 0, left: 0 })

    // Generate a unified Client ID for this session
    // This ensures Tiptap (Collab Plugin) and our Hook use the SAME identity.
    const clientId = useMemo(() => Math.floor(Math.random() * 1000000000).toString(), [])

    // Collab State Fetching
    const collabState = useQuery(api.collab.getCollabState, pageId ? { pageId } : "skip")

    // We wait for collab state only if pageId is provided
    const isReady = !pageId || !!collabState

    // Determine the safe starting version to prevent loop/crash
    const effectiveVersion = useMemo(() => {
      if (!collabState) return 0
      const { version, snapshotVersion } = collabState

      // 1. If we have a verified Snapshot Version, use it (Modern System)
      if ((snapshotVersion || 0) > 0) return snapshotVersion!

      // 2. If content is empty/new, safe to start at 0 (New Page)
      const hasContent = content && (typeof content === 'string' ? content.length > 2 : Object.keys(content).length > 0)
      if (!hasContent) return 0

      // 3. Fallback: Legacy page with content but no snapshot version. Assume content is HEAD.
      return version
    }, [collabState, content])

    const saveSnapshot = useMutation(api.collab.saveSnapshot)
    const updatePage = useMutation(api.pages.update) // Keep for title/icon updates if needed, though onSave handles content

    const debouncedSave = useDebouncedCallback(
      async (newContent: string, editorInstance: any) => {
        if (!editorInstance || !pageId) return
        setSaveStatus("saving")
        try {
          // 1. Save Snapshot (Collab-aware persistence)
          // We need the current version from the editor state to tag the snapshot correctly
          const { getVersion } = await import("@tiptap/pm/collab")
          const version = getVersion(editorInstance.state)

          await saveSnapshot({
            pageId,
            content: newContent,
            version
          })

          // 2. Call external handler (optional, for other side effects)
          await onSave(newContent)

          setSaveStatus("saved")
          setTimeout(() => setSaveStatus("idle"), 1000)
        } catch (error) {
          console.error("Save failed:", error)
          setSaveStatus("error")
        }
      },
      2000 // Increase debounce to reduce snapshot frequency
    )

    const editor = useEditor({
      extensions: [
        StarterKit.configure({
          heading: {
            levels: [1, 2, 3],
          },
          history: false, // Disable default history for collab compatibility
        } as any),
        Placeholder.configure({
          placeholder,
        }),
        Link.configure({
          openOnClick: false,
          HTMLAttributes: {
            class: "text-primary underline",
          },
        }),
        Typography,
        WikiLink.configure({
          onWikiLinkClick,
          onSuggestionStart: (query, position) => {
            queueMicrotask(() => {
              // Calculate actual position from editor
              const editorElement = document.querySelector(".ProseMirror")
              if (editorElement) {
                const selection = window.getSelection()
                if (selection && selection.rangeCount > 0) {
                  const range = selection.getRangeAt(0)
                  const rangeRect = range.getBoundingClientRect()
                  setSuggestionPosition({
                    top: rangeRect.bottom + window.scrollY + 4,
                    left: rangeRect.left + window.scrollX,
                  })
                }
              }
              setSuggestionQuery(query)
              setShowSuggestion(true)
            })
          },
          onSuggestionUpdate: (query) => {
            queueMicrotask(() => {
              setSuggestionQuery(query)
            })
          },
          onSuggestionEnd: () => {
            queueMicrotask(() => {
              setShowSuggestion(false)
            })
          },
        }),
        AutoCloseBrackets,
        // Add Collab ONLY if ready and pageId exists
        ...(pageId && collabState ? [CollabExtension.configure({ version: effectiveVersion, clientID: clientId })] : [])
      ],
      content,
      editable,
      editorProps: {
        attributes: {
          class:
            "prose prose-invert prose-sm sm:prose-base max-w-none focus:outline-none min-h-[300px]",
        },
      },
      onUpdate: ({ editor }) => {
        // Notify that user is typing
        onTyping?.()
        // We still save snapshots!
        const json = JSON.stringify(editor.getJSON())
        debouncedSave(json, editor)
      },
      immediatelyRender: false,
    }, [isReady ? "ready" : "loading"])
    // ^ Key dependency to force re-initialization when ready state changes, 
    // although simply waiting to render handles it better. 
    // But useEditor hook runs unconditionally.
    // So passing a dependency array to useEditor is the right way to update extensions?
    // useEditor doesn't officially support dynamic extensions easily except via re-mount.
    // The key prop is not available on the hook.
    // However, since we return NULL when !isReady, the editor is not mounted?
    // No, hooks run before return.
    // If we want to DELAY useEditor until ready, we must conditionally call it? No, hooks rules.
    // Solution: We rely on the fact that if !isReady, we don't render <EditorContent>.
    // BUT the hook runs BEFORE that.
    // So useEditor runs with `pageId && collabState` being undefined/false first time.
    // Then it effectively initializes WITHOUT collab.
    // Then when `collabState` arrives, component re-renders. 
    // We need useEditor to re-initialize.
    // useEditor has a dependency array as 2nd arg.


    // Sync Hook
    useConvexCollab(editor, pageId as Id<"pages">, clientId, effectiveVersion)

    // Expose methods via ref for external content updates
    useImperativeHandle(
      ref,
      () => ({
        setContent: (newContent: any) => {
          if (editor) {
            editor.commands.setContent(newContent)
          }
        },
        getContent: () => {
          if (editor) {
            return editor.getJSON()
          }
          return null
        },
      }),
      [editor]
    )

    // Handle Cmd+S for immediate save
    useEffect(() => {
      const handleKeyDown = (e: KeyboardEvent) => {
        if ((e.metaKey || e.ctrlKey) && e.key === "s") {
          e.preventDefault()
          if (editor) {
            setSaveStatus("saving")
            onSave(JSON.stringify(editor.getJSON()))
              .then(() => {
                setSaveStatus("saved")
                setTimeout(() => setSaveStatus("idle"), 2000)
              })
              .catch(() => setSaveStatus("error"))
          }
        }
      }

      document.addEventListener("keydown", handleKeyDown)
      return () => document.removeEventListener("keydown", handleKeyDown)
    }, [editor, onSave])

    const handleSuggestionSelect = useCallback((title: string) => {
      if (editor) {
        editor.commands.insertWikiLink(title)
        queueMicrotask(() => setShowSuggestion(false))
      }
    }, [editor])

    if (!isReady) {
      return <div className="min-h-[300px] flex items-center justify-center text-muted-foreground animate-pulse">Cargando editor colaborativo...</div>
    }

    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <Toolbar editor={editor} />
          <SaveIndicator status={saveStatus} />
        </div>
        <EditorContent editor={editor} />
        {showSuggestion && (
          <WikiLinkSuggestion
            workspaceId={workspaceId}
            query={suggestionQuery}
            onSelect={handleSuggestionSelect}
            onClose={() => setShowSuggestion(false)}
            position={suggestionPosition}
          />
        )}
        <style jsx global>{`
          .ProseMirror p.is-empty.is-editor-empty:has(.wiki-link)::before {
            content: none !important;
          }
           /* Collaboration Cursors */
          .ProseMirror .collaboration-cursor__caret {
            border-left: 1px solid #0d0d0d;
            border-right: 1px solid #0d0d0d;
            margin-left: -1px;
            margin-right: -1px;
            pointer-events: none;
            position: relative;
            word-break: normal;
          }
        `}</style>
      </div>
    )
  }
)

function SaveIndicator({ status }: { status: SaveStatus }) {
  const config = {
    idle: { icon: IconCloud, text: "", className: "text-muted-foreground opacity-50" },
    saving: {
      icon: IconLoader2,
      text: "Guardando...",
      className: "text-muted-foreground",
    },
    saved: { icon: IconCloudCheck, text: "Guardado", className: "text-green-500" },
    error: { icon: IconCloud, text: "Error", className: "text-destructive" },
  }

  const { icon: Icon, text, className } = config[status]

  if (status === "idle") return null

  return (
    <div className={cn("flex items-center gap-1.5 text-xs", className)}>
      <Icon className={cn("size-4", status === "saving" && "animate-spin")} />
      <span>{text}</span>
    </div>
  )
}

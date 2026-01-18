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
import { forwardRef, useCallback, useEffect, useImperativeHandle, useState, useMemo, useRef } from "react"
import { IconCloud, IconCloudCheck, IconLoader2 } from "@tabler/icons-react"
import { cn } from "@/lib/utils"
import { Id } from "@/convex/_generated/dataModel"
import { WikiLinkSuggestion } from "./wikilink-suggestion"

import { useConvexCollab } from "./use-convex-collab"
import { collab, receiveTransaction, getVersion } from "@tiptap/pm/collab"
import { Step } from "@tiptap/pm/transform"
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
    const pendingStepsApplied = useRef(false)
    // Ref to capture initial content only once (to avoid editor recreation on content updates)
    const initialContentRef = useRef<string | null>(null)

    // Generate a unified Client ID for this session
    const clientId = useMemo(() => Math.floor(Math.random() * 1000000000).toString(), [])

    // Fetch initial collab data (includes pending steps)
    const initialCollab = useQuery(
      api.collab.getInitialCollabData,
      pageId ? { pageId } : "skip"
    )

    // Capture initial content only once when collab data first loads
    if (initialCollab?.content && initialContentRef.current === null) {
      initialContentRef.current = initialCollab.content
    }

    // Determine the starting version for the collab plugin
    // We start at snapshotVersion because that's what the content represents
    const startVersion = useMemo(() => {
      if (!initialCollab) return 0
      return initialCollab.snapshotVersion
    }, [initialCollab])

    // The target version we need to reach
    const targetVersion = useMemo(() => {
      if (!initialCollab) return 0
      return initialCollab.latestVersion
    }, [initialCollab])

    // We're ready when initialCollab is loaded (or no pageId)
    const isReady = !pageId || !!initialCollab

    const saveSnapshot = useMutation(api.collab.saveSnapshot)

    const debouncedSave = useDebouncedCallback(
      async (newContent: string, editorInstance: any) => {
        if (!editorInstance || !pageId) return
        setSaveStatus("saving")
        try {
          // Get current version from editor
          const collabPluginKey = 'collab$'
          const hasCollabPlugin = editorInstance.state.plugins.some(
            (p: any) => p.key?.startsWith?.(collabPluginKey)
          )
          const version = hasCollabPlugin ? getVersion(editorInstance.state) : startVersion

          await saveSnapshot({
            pageId,
            content: newContent,
            version
          })

          await onSave(newContent)

          setSaveStatus("saved")
          setTimeout(() => setSaveStatus("idle"), 1000)
        } catch (error) {
          console.error("Save failed:", error)
          setSaveStatus("error")
        }
      },
      2000
    )

    // Create the editor - use snapshot content as initial
    const editor = useEditor({
      extensions: [
        StarterKit.configure({
          heading: { levels: [1, 2, 3] },
          history: false, // Disable for collab
        } as any),
        Placeholder.configure({ placeholder }),
        Link.configure({
          openOnClick: false,
          HTMLAttributes: { class: "text-primary underline" },
        }),
        Typography,
        WikiLink.configure({
          onWikiLinkClick,
          onSuggestionStart: (query, position) => {
            queueMicrotask(() => {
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
            queueMicrotask(() => setSuggestionQuery(query))
          },
          onSuggestionEnd: () => {
            queueMicrotask(() => setShowSuggestion(false))
          },
        }),
        AutoCloseBrackets,
        // Add Collab plugin if we have a pageId and collab data
        ...(pageId && initialCollab
          ? [CollabExtension.configure({ version: startVersion, clientID: clientId })]
          : [])
      ],
      content: initialContentRef.current ? (() => {
        try {
          return JSON.parse(initialContentRef.current)
        } catch {
          return initialContentRef.current
        }
      })() : content,
      editable,
      editorProps: {
        attributes: {
          class: "prose prose-invert prose-sm sm:prose-base max-w-none focus:outline-none min-h-[300px]",
        },
      },
      onUpdate: ({ editor }) => {
        onTyping?.()
        const json = JSON.stringify(editor.getJSON())
        debouncedSave(json, editor)
      },
      immediatelyRender: false,
      // Only re-create editor when isReady changes (first load) or startVersion changes
      // NOT when content changes (that's handled by step sync)
    }, [isReady, startVersion])

    // Apply pending steps after editor is created
    useEffect(() => {
      if (!editor || !initialCollab || pendingStepsApplied.current) return
      if (initialCollab.pendingSteps.length === 0) {
        pendingStepsApplied.current = true
        return
      }

      // Check if collab plugin is installed
      const collabPluginKey = 'collab$'
      const hasCollabPlugin = editor.state.plugins.some(
        (p: any) => p.key?.startsWith?.(collabPluginKey)
      )
      if (!hasCollabPlugin) return

      try {
        // Parse and apply pending steps
        const pmSteps = initialCollab.pendingSteps.map(s =>
          Step.fromJSON(editor.schema, JSON.parse(s.step))
        )
        const clientIds = initialCollab.pendingSteps.map(s => s.clientId)

        const tr = receiveTransaction(editor.state, pmSteps, clientIds)
        if (tr) {
          editor.view.dispatch(tr)
          if (process.env.NODE_ENV === 'development') {
            console.log(`[Collab] Applied ${pmSteps.length} pending steps on load. Version: ${initialCollab.latestVersion}`)
          }
        }
        pendingStepsApplied.current = true
      } catch (err) {
        console.error('[Collab] Error applying pending steps:', err)
        pendingStepsApplied.current = true
      }
    }, [editor, initialCollab])

    // Reset pending steps flag and initial content ref when page changes
    useEffect(() => {
      pendingStepsApplied.current = false
      initialContentRef.current = null
    }, [pageId])

    // Sync Hook for ongoing collaboration
    useConvexCollab(
      isReady && editor ? editor : null,
      pageId,
      clientId,
      targetVersion // Start syncing from the latest version
    )

    // Expose methods via ref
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

    // Handle Cmd+S
    useEffect(() => {
      const handleKeyDown = async (e: KeyboardEvent) => {
        if ((e.metaKey || e.ctrlKey) && e.key === "s") {
          e.preventDefault()
          if (editor && pageId) {
            setSaveStatus("saving")
            try {
              const content = JSON.stringify(editor.getJSON())

              // Get current version from editor collab plugin
              const collabPluginKey = 'collab$'
              const hasCollabPluginInstalled = editor.state.plugins.some(
                (p: any) => p.key?.startsWith?.(collabPluginKey)
              )
              const version = hasCollabPluginInstalled ? getVersion(editor.state) : startVersion

              // Save both snapshot and content
              await saveSnapshot({ pageId, content, version })
              await onSave(content)

              setSaveStatus("saved")
              setTimeout(() => setSaveStatus("idle"), 2000)
            } catch (error) {
              console.error("Save failed:", error)
              setSaveStatus("error")
            }
          }
        }
      }

      document.addEventListener("keydown", handleKeyDown)
      return () => document.removeEventListener("keydown", handleKeyDown)
    }, [editor, onSave, pageId, saveSnapshot, startVersion])

    const handleSuggestionSelect = useCallback((title: string) => {
      if (editor) {
        editor.commands.insertWikiLink(title)
        queueMicrotask(() => setShowSuggestion(false))
      }
    }, [editor])

    if (!isReady) {
      return (
        <div className="min-h-[300px] flex items-center justify-center text-muted-foreground animate-pulse">
          Cargando editor colaborativo...
        </div>
      )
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

"use client"

import { useEditor, EditorContent } from "@tiptap/react"
import StarterKit from "@tiptap/starter-kit"
import Placeholder from "@tiptap/extension-placeholder"
import Link from "@tiptap/extension-link"
import Typography from "@tiptap/extension-typography"
import { WikiLink } from "./wikilink-extension"
import { AutoCloseBrackets } from "./auto-close-brackets"
import { Toolbar } from "./toolbar"
import { useDebouncedCallback } from "@/hooks/use-debounce"
import { forwardRef, useCallback, useEffect, useImperativeHandle, useState } from "react"
import { IconCloud, IconCloudCheck, IconLoader2 } from "@tabler/icons-react"
import { cn } from "@/lib/utils"
import { Id } from "@/convex/_generated/dataModel"
import { WikiLinkSuggestion } from "./wikilink-suggestion"

type SaveStatus = "idle" | "saving" | "saved" | "error"

interface TiptapEditorProps {
  workspaceId: Id<"workspaces">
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

    const debouncedSave = useDebouncedCallback(
      async (newContent: string) => {
        setSaveStatus("saving")
        try {
          await onSave(newContent)
          setSaveStatus("saved")
          setTimeout(() => setSaveStatus("idle"), 2000)
        } catch (error) {
          console.error("Save failed:", error)
          setSaveStatus("error")
        }
      },
      1500
    )

    const editor = useEditor({
      extensions: [
        StarterKit.configure({
          heading: {
            levels: [1, 2, 3],
          },
        }),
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
        const json = JSON.stringify(editor.getJSON())
        debouncedSave(json)
      },
      immediatelyRender: false,
    })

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

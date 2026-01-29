"use client"

import { useEditor, EditorContent, JSONContent } from "@tiptap/react"
import StarterKit from "@tiptap/starter-kit"
import Placeholder from "@tiptap/extension-placeholder"
import Typography from "@tiptap/extension-typography"
import { WikiLink } from "./wikilink-extension"
import { AutoCloseBrackets } from "./auto-close-brackets"
import { Toolbar } from "./toolbar"
import { useDebouncedCallback } from "@/hooks/use-debounce"
import { useOffline } from "@/hooks/use-offline"
import { forwardRef, useCallback, useEffect, useImperativeHandle, useState, useRef } from "react"
import { IconCloud, IconCloudCheck, IconLoader2 } from "@tabler/icons-react"
import { cn } from "@/lib/utils"
import { Id } from "@/convex/_generated/dataModel"
import { WikiLinkSuggestion } from "./wikilink-suggestion"
import { toast } from "sonner"
import { useQuery, useMutation } from "convex/react"
import { api } from "@/convex/_generated/api"
import { useAuth } from "@clerk/nextjs"

type SaveStatus = "idle" | "saving" | "saved" | "error"

interface TiptapEditorProps {
  workspaceId: Id<"workspaces">
  pageId?: Id<"pages">
  content: JSONContent | string
  onSave: (content: string) => Promise<void>
  onWikiLinkClick: (title: string) => void
  onTyping?: () => void
  placeholder?: string
  editable?: boolean
}

export interface TiptapEditorRef {
  setContent: (content: JSONContent | string) => void
  getContent: () => JSONContent | null
}

export const TiptapEditor = forwardRef<TiptapEditorRef, TiptapEditorProps>(
  function TiptapEditor(
    {
      workspaceId,
      pageId,
      content,
      onSave: _onSave, // eslint-disable-line @typescript-eslint/no-unused-vars -- Kept for interface compatibility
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

    const { userId } = useAuth()

    // Query para detectar cambios externos en la página
    const page = useQuery(api.pages.get, pageId ? { pageId } : "skip")
    const updatePage = useMutation(api.pages.update)
    const setTyping = useMutation(api.presence.setTyping)

    // Typing indicator state
    const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null)
    const isTypingRef = useRef(false)

    // Offline support
    const { isOnline, savePendingChange, getPendingChange, removePendingChange } = useOffline()

    // Query para obtener info del usuario que editó (solo cuando hay cambio externo)
    const updaterInfo = useQuery(
      api.users.getByUserId,
      page?.updatedBy && page.updatedBy !== userId
        ? { odlUserId: page.updatedBy }
        : "skip"
    )

    // Track de timestamps para detectar cambios externos
    const lastKnownUpdateRef = useRef<number | null>(null)
    const toastShownRef = useRef(false)

    // Capturar timestamp inicial cuando carga la página
    useEffect(() => {
      if (page && lastKnownUpdateRef.current === null) {
        lastKnownUpdateRef.current = page.updatedAt
      }
    }, [page])

    // Detectar cambios externos y mostrar toast
    useEffect(() => {
      if (!page || !lastKnownUpdateRef.current || !userId) return

      // Si la página fue actualizada después de lo que conocíamos
      // Y NO fuimos nosotros quien la actualizó
      if (page.updatedAt > lastKnownUpdateRef.current && page.updatedBy !== userId) {
        // Solo mostrar toast una vez por sesión de edición
        if (!toastShownRef.current) {
          toastShownRef.current = true
          const updaterName = updaterInfo?.name || updaterInfo?.email || "Otro usuario"
          toast.info(
            `${updaterName} actualizó esta página. Tus cambios locales se perderán si recargas.`,
            {
              duration: Infinity,
              action: {
                label: "Recargar",
                onClick: () => window.location.reload()
              },
              closeButton: true,
            }
          )
        }
      }

      // Actualizar el timestamp conocido
      lastKnownUpdateRef.current = page.updatedAt
    }, [page, userId, updaterInfo])

    // Reset toast flag cuando cambia de página
    useEffect(() => {
      toastShownRef.current = false
      lastKnownUpdateRef.current = null
    }, [pageId])

    // Manejar indicador de typing
    const handleTyping = useCallback(() => {
      if (!pageId) return

      // Si no estábamos escribiendo, marcar como escribiendo
      if (!isTypingRef.current) {
        isTypingRef.current = true
        setTyping({ pageId, isTyping: true })
      }

      // Limpiar timeout anterior
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current)
      }

      // Establecer nuevo timeout para dejar de escribir después de 3 segundos
      typingTimeoutRef.current = setTimeout(() => {
        isTypingRef.current = false
        setTyping({ pageId, isTyping: false })
      }, 3000)
    }, [pageId, setTyping])

    // Limpiar typing al desmontar o cambiar de página
    useEffect(() => {
      return () => {
        if (typingTimeoutRef.current) {
          clearTimeout(typingTimeoutRef.current)
        }
        if (pageId && isTypingRef.current) {
          setTyping({ pageId, isTyping: false })
        }
      }
    }, [pageId, setTyping])

    // Auto-save con debounce de 2 segundos
    const debouncedSave = useDebouncedCallback(
      async (newContent: string) => {
        if (!pageId) return

        // Si estamos offline, guardar localmente
        if (!isOnline) {
          savePendingChange(pageId, newContent)
          setSaveStatus("saved")
          setTimeout(() => setSaveStatus("idle"), 1000)
          return
        }

        setSaveStatus("saving")
        try {
          await updatePage({ pageId, content: newContent })
          // Actualizar nuestro timestamp para evitar auto-toast
          lastKnownUpdateRef.current = Date.now()
          // Eliminar cualquier cambio pendiente al guardar exitosamente
          removePendingChange(pageId)
          setSaveStatus("saved")
          setTimeout(() => setSaveStatus("idle"), 1000)
        } catch (error) {
          console.error("Save failed:", error)
          // Si falla, guardar localmente
          savePendingChange(pageId, newContent)
          setSaveStatus("error")
          toast.error("Error al guardar - guardado localmente")
        }
      },
      2000
    )

    // Sincronizar cambios pendientes cuando volvemos online
    useEffect(() => {
      if (!isOnline || !pageId) return

      const pendingChange = getPendingChange(pageId)
      if (pendingChange) {
        // Intentar sincronizar el cambio pendiente
        const syncPending = async () => {
          try {
            await updatePage({ pageId, content: pendingChange.content })
            removePendingChange(pageId)
            toast.success("Cambios sincronizados")
          } catch (error) {
            console.error("Failed to sync pending change:", error)
          }
        }
        syncPending()
      }
    }, [isOnline, pageId, getPendingChange, removePendingChange, updatePage])

    // Crear el editor
    const editor = useEditor({
      extensions: [
        StarterKit.configure({
          heading: { levels: [1, 2, 3] },
        }),
        Placeholder.configure({ placeholder }),
        Typography,
        WikiLink.configure({
          onWikiLinkClick,
          onSuggestionStart: (query: string, _position: { top: number; left: number }) => {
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
          onSuggestionUpdate: (query: string) => {
            queueMicrotask(() => setSuggestionQuery(query))
          },
          onSuggestionEnd: () => {
            queueMicrotask(() => setShowSuggestion(false))
          },
        }),
        AutoCloseBrackets,
      ],
      content,
      editable,
      editorProps: {
        attributes: {
          class: "prose prose-invert prose-sm sm:prose-base max-w-none focus:outline-none min-h-[300px]",
        },
      },
      onUpdate: ({ editor }) => {
        onTyping?.()
        handleTyping() // Actualizar indicador de typing en tiempo real
        const json = JSON.stringify(editor.getJSON())
        debouncedSave(json)
      },
      immediatelyRender: false,
    })

    // Expose methods via ref
    useImperativeHandle(
      ref,
      () => ({
        setContent: (newContent: JSONContent | string) => {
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

    // Handle Cmd+S para guardar manual
    useEffect(() => {
      const handleKeyDown = async (e: KeyboardEvent) => {
        if ((e.metaKey || e.ctrlKey) && e.key === "s") {
          e.preventDefault()
          if (editor && pageId) {
            setSaveStatus("saving")
            try {
              const content = JSON.stringify(editor.getJSON())
              await updatePage({ pageId, content })
              lastKnownUpdateRef.current = Date.now()
              setSaveStatus("saved")
              setTimeout(() => setSaveStatus("idle"), 2000)
            } catch (error) {
              console.error("Save failed:", error)
              setSaveStatus("error")
              toast.error("Error al guardar")
            }
          }
        }
      }

      document.addEventListener("keydown", handleKeyDown)
      return () => document.removeEventListener("keydown", handleKeyDown)
    }, [editor, pageId, updatePage])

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

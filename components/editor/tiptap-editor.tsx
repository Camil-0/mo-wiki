"use client"

import { useEditor, EditorContent, Extension, JSONContent } from "@tiptap/react"
import StarterKit from "@tiptap/starter-kit"
import Placeholder from "@tiptap/extension-placeholder"
import Link from "@tiptap/extension-link"
import Typography from "@tiptap/extension-typography"
import { WikiLink } from "./wikilink-extension"
import { AutoCloseBrackets } from "./auto-close-brackets"
import { Toolbar } from "./toolbar"
import { useDebouncedCallback } from "@/hooks/use-debounce"
import { forwardRef, useCallback, useEffect, useImperativeHandle, useState, useRef, useMemo } from "react"
import { IconCloud, IconCloudCheck, IconLoader2 } from "@tabler/icons-react"
import { cn } from "@/lib/utils"
import { Id } from "@/convex/_generated/dataModel"
import { WikiLinkSuggestion } from "./wikilink-suggestion"
import { toast } from "sonner"

import { useConvexCollab } from "./use-convex-collab"
import { collab, receiveTransaction, getVersion, sendableSteps } from "@tiptap/pm/collab"
import { Step } from "@tiptap/pm/transform"
import { useQuery, useMutation } from "convex/react"
import { api } from "@/convex/_generated/api"
import type { Editor } from "@tiptap/react"
import type { EditorState } from "@tiptap/pm/state"

type SaveStatus = "idle" | "saving" | "saved" | "error"

// Generate a random client ID for collaboration (called once at module load)
const generateClientId = () => Math.floor(Math.random() * 1000000000).toString()

// Wrap ProseMirror Collab plugin in a Tiptap Extension
const CollabExtension = Extension.create<{ version: number; clientID: string | number }>({
  name: 'collab',
  addProseMirrorPlugins() {
    return [collab({ version: this.options.version, clientID: this.options.clientID })]
  }
})

// Helper to check if collab plugin is installed
function hasCollabPlugin(state: EditorState): boolean {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return state.plugins.some((p: any) => p.key?.startsWith?.('collab$'))
}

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
      onSave: _onSave, // eslint-disable-line @typescript-eslint/no-unused-vars -- Kept for interface compatibility, unused in collab mode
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
    // Track when collab is ready (pending steps applied and editor is at correct version)
    const [collabReady, setCollabReady] = useState(false)
    // Stable Client ID for this session - useState with lazy init ensures it's only generated once
    const [clientId] = useState(() => generateClientId())
    // Track captured initial content (captured once per pageId)
    const [capturedContent, setCapturedContent] = useState<string | null>(null)

    // Track last full content save time to ensure periodic persistence
    const lastFullSaveTime = useRef<number>(0)

    // Fetch initial collab data (includes pending steps)
    const initialCollab = useQuery(
      api.collab.getInitialCollabData,
      pageId ? { pageId } : "skip"
    )

    // Capture initial content only once when collab data first loads
    // Using useEffect to avoid ref access during render
    useEffect(() => {
      if (initialCollab?.content && capturedContent === null) {
        setCapturedContent(initialCollab.content) // eslint-disable-line react-hooks/set-state-in-effect -- Intentional: capture initial content from external query
      }
    }, [initialCollab?.content, capturedContent])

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
      async (newContent: string, editorInstance: Editor | null) => {
        if (!editorInstance || !pageId) return

        // Check if collab plugin is installed
        const collabPluginInstalled = hasCollabPlugin(editorInstance.state)

        // WAIT FOR PENDING STEPS TO CONFIRM
        if (collabPluginInstalled && collabState?.hasPendingStepsRef?.current) {
          if (process.env.NODE_ENV === 'development') {
            console.log('[Collab] Pending steps detected, waiting for confirmation...')
          }

          let cleanupCallback: (() => void) | undefined

          // Create a promise that resolves when steps are confirmed
          const waitForConfirmation = new Promise<boolean>((resolve) => {
            const checkAndResolve = () => {
              if (!collabState.hasPendingStepsRef.current) {
                if (process.env.NODE_ENV === 'development') {
                  console.log('[Collab] Steps confirmed, proceeding with save')
                }
                resolve(true)
              }
            }

            // Check immediately in case it cleared between check and callback setup
            if (!collabState.hasPendingStepsRef.current) {
              resolve(true)
              return
            }

            // Set up listener for confirmation
            if (collabState.onStepsConfirmed) {
              cleanupCallback = collabState.onStepsConfirmed(checkAndResolve)
            } else {
              resolve(false) // No collab state available
            }
          })

          // Timeout after 5 seconds
          const timeout = new Promise<boolean>((resolve) => {
            setTimeout(() => {
              if (process.env.NODE_ENV === 'development') {
                console.warn('[Collab] Timeout waiting for step confirmation')
              }
              resolve(false)
            }, 5000)
          })

          try {
            await Promise.race([waitForConfirmation, timeout])
          } finally {
            if (cleanupCallback) {
              cleanupCallback()
            }
          }
        }

        // FINAL CHECK: verify no pending steps remain
        if (collabPluginInstalled) {
          const sendable = sendableSteps(editorInstance.state)
          if (sendable && sendable.steps.length > 0) {
            if (process.env.NODE_ENV === 'development') {
              console.log(`[Collab] ${sendable.steps.length} steps still pending, scheduling retry`)
            }
            // Retry after short delay
            setTimeout(() => {
              const latestContent = JSON.stringify(editorInstance.getJSON())
              debouncedSave(latestContent, editorInstance)
            }, 500)
            return
          }
        }

        setSaveStatus("saving")
        try {
          // CRITICAL: Always get fresh content from editor at save time, not the debounced parameter
          // The debounced parameter might be stale (from 2 seconds ago)
          const freshContent = JSON.stringify(editorInstance.getJSON())
          const version = collabPluginInstalled ? getVersion(editorInstance.state) : startVersion

          // Determine if we should do a full content save (update page.content)
          // Full save every 30 seconds to ensure persistence, otherwise metadata-only
          const now = Date.now()
          const timeSinceLastFullSave = now - lastFullSaveTime.current
          const shouldDoFullSave = timeSinceLastFullSave > 30000  // 30 seconds

          if (process.env.NODE_ENV === 'development') {
            console.log(`[Collab] Saving snapshot at version ${version} (full: ${shouldDoFullSave})`)
          }

          const result = await saveSnapshot({
            pageId,
            content: freshContent,
            version,
            updatePageContent: shouldDoFullSave,  // Periodic full saves for persistence, metadata-only otherwise
          })

          if (shouldDoFullSave) {
            lastFullSaveTime.current = now
          }

          // Note: onSave callback is kept for backwards compatibility but is no-op in collab mode
          // Content is persisted via saveSnapshot, wikilinks are synced on snapshot save

          // HANDLE STALE VERSION WITH RETRY
          if (result && 'updated' in result && !result.updated) {
            if (result.reason === "stale_version") {
              if (process.env.NODE_ENV === 'development') {
                console.log(
                  `[Collab] Stale version detected, retrying with fresh content`
                )
              }

              // Don't show error to user - just retry
              setTimeout(() => {
                const latestContent = JSON.stringify(editorInstance.getJSON())
                debouncedSave(latestContent, editorInstance)
              }, 200)
              return
            }
          }

          setSaveStatus("saved")
          setTimeout(() => setSaveStatus("idle"), 1000)
        } catch (error) {
          console.error("Save failed:", error)
          setSaveStatus("error")
          toast.error("Error al guardar")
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
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
        } as any), // StarterKit types don't expose history option
        Placeholder.configure({ placeholder }),
        // Link.configure({
        //   openOnClick: false,
        //   HTMLAttributes: { class: "text-primary underline" },
        // }),
        Typography,
        WikiLink.configure({
          onWikiLinkClick,
          // eslint-disable-next-line @typescript-eslint/no-unused-vars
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
        // Add Collab plugin if we have a pageId and collab data
        ...(pageId && initialCollab
          ? [CollabExtension.configure({ version: startVersion, clientID: clientId })]
          : [])
      ],
      content: capturedContent ? (() => {
        try {
          return JSON.parse(capturedContent)
        } catch {
          return capturedContent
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

      // Check if collab plugin is installed
      if (!hasCollabPlugin(editor.state)) return

      // If no pending steps, we're already at the correct version
      if (initialCollab.pendingSteps.length === 0) {
        pendingStepsApplied.current = true
        setCollabReady(true) // eslint-disable-line react-hooks/set-state-in-effect -- Intentional: signal collab readiness after checking external state
        if (process.env.NODE_ENV === 'development') {
          console.log(`[Collab] No pending steps, ready at version ${initialCollab.snapshotVersion}`)
        }
        return
      }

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
        setCollabReady(true)
      } catch (err) {
        console.error('[Collab] Error applying pending steps:', err)
        pendingStepsApplied.current = true
        setCollabReady(true)
      }
    }, [editor, initialCollab])

    // Reset pending steps flag, captured content, and collabReady when page changes
    useEffect(() => { // eslint-disable-line react-hooks/set-state-in-effect -- Intentional: reset state on page change
      pendingStepsApplied.current = false
      setCapturedContent(null)
      setCollabReady(false)
    }, [pageId])

    // Sync Hook for ongoing collaboration
    // Only start syncing AFTER pending steps have been applied (collabReady=true)
    // This prevents race conditions where subscription fires before editor is at correct version
    const collabState = useConvexCollab(
      collabReady && editor ? editor : null,
      pageId,
      clientId,
      targetVersion // Start syncing from the latest version (after pending steps applied)
    )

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

    // Handle Cmd+S
    useEffect(() => {
      const handleKeyDown = async (e: KeyboardEvent) => {
        if ((e.metaKey || e.ctrlKey) && e.key === "s") {
          e.preventDefault()
          if (editor && pageId) {
            // Get current version from editor collab plugin
            const hasCollabPluginInstalled = hasCollabPlugin(editor.state)

            // WAIT FOR PENDING STEPS (same as debouncedSave)
            if (hasCollabPluginInstalled && collabState?.hasPendingStepsRef?.current) {
              setSaveStatus("saving")

              let cleanupCallback: (() => void) | undefined
              const waitForConfirmation = new Promise<boolean>((resolve) => {
                const checkAndResolve = () => {
                  if (!collabState.hasPendingStepsRef.current) {
                    resolve(true)
                  }
                }

                if (!collabState.hasPendingStepsRef.current) {
                  resolve(true)
                  return
                }

                if (collabState.onStepsConfirmed) {
                  cleanupCallback = collabState.onStepsConfirmed(checkAndResolve)
                } else {
                  resolve(false)
                }
              })

              const timeout = new Promise<boolean>((resolve) => {
                setTimeout(() => resolve(false), 2000)
              })

              try {
                await Promise.race([waitForConfirmation, timeout])
              } finally {
                if (cleanupCallback) {
                  cleanupCallback()
                }
              }
            }

            // Final check
            if (hasCollabPluginInstalled) {
              const sendable = sendableSteps(editor.state)
              if (sendable && sendable.steps.length > 0) {
                if (process.env.NODE_ENV === 'development') {
                  console.log(`[Collab] Cmd+S: ${sendable.steps.length} steps still pending`)
                }
                setSaveStatus("saving")
                setTimeout(() => setSaveStatus("idle"), 500)
                return
              }
            }

            setSaveStatus("saving")
            try {
              const content = JSON.stringify(editor.getJSON())
              const version = hasCollabPluginInstalled ? getVersion(editor.state) : startVersion

              // Save snapshot (content persistence is handled by collab system)
              const result = await saveSnapshot({ pageId, content, version })

              // Handle stale version with retry (same as debouncedSave)
              if (result && 'updated' in result && !result.updated) {
                if (result.reason === "stale_version") {
                  if (process.env.NODE_ENV === 'development') {
                    console.log('[Collab] Cmd+S: Stale version, retrying')
                  }
                  setTimeout(() => {
                    const latestContent = JSON.stringify(editor.getJSON())
                    debouncedSave(latestContent, editor)
                  }, 200)
                  return
                }
              }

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
    }, [editor, pageId, saveSnapshot, startVersion, collabState, debouncedSave])

    // Save final snapshot on unmount with updatePageContent: true
    useEffect(() => {
      return () => {
        // On unmount, save final snapshot WITH content update so page.content is current for next load
        if (editor && pageId) {
          const finalContent = JSON.stringify(editor.getJSON())
          const hasCollabPluginInstalled = hasCollabPlugin(editor.state)
          const version = hasCollabPluginInstalled ? getVersion(editor.state) : startVersion

          if (process.env.NODE_ENV === 'development') {
            console.log(`[Collab] Saving final snapshot on unmount at version ${version}`)
          }

          // Use void to explicitly ignore the promise (cleanup functions must be synchronous)
          void saveSnapshot({
            pageId,
            content: finalContent,
            version,
            updatePageContent: true,  // Update page.content on unmount
          })
        }
      }
    }, [editor, pageId, startVersion, saveSnapshot])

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


import { useEffect, useState, useRef, useCallback } from "react"
import { useQuery, useMutation } from "convex/react"
import { api } from "@/convex/_generated/api"
import { Id } from "@/convex/_generated/dataModel"
import { Editor } from "@tiptap/react"
import { sendableSteps, receiveTransaction, getVersion } from "@tiptap/pm/collab"
import { Step } from "@tiptap/pm/transform"

// Helper to check if collab plugin is installed
function hasCollabPlugin(state: any): boolean {
    const collabPluginKey = 'collab$'
    return state.plugins.some((p: any) => p.key?.startsWith?.(collabPluginKey))
}

export function useConvexCollab(
    editor: Editor | null,
    pageId: Id<"pages"> | undefined,
    clientId: string,
    startVersion: number
) {
    // Track the current synced version - start at the version the editor was initialized with
    const [syncedVersion, setSyncedVersion] = useState<number>(-1)
    const inFlightVersion = useRef<number | null>(null)
    const isInitialized = useRef(false)

    // Initialize syncedVersion when editor becomes ready
    useEffect(() => {
        if (editor && pageId && startVersion >= 0 && !isInitialized.current) {
            // Check if collab plugin is actually installed
            if (hasCollabPlugin(editor.state)) {
                if (process.env.NODE_ENV === 'development') {
                    console.log(`[Collab] Initialized at version ${startVersion}`)
                }
                setSyncedVersion(startVersion)
                isInitialized.current = true
            }
        }
    }, [editor, pageId, startVersion])

    // Reset initialization when pageId changes (navigating to different page)
    useEffect(() => {
        isInitialized.current = false
        setSyncedVersion(-1)
    }, [pageId])

    // Subscribe to new steps from server
    const newSteps = useQuery(
        api.collab.getSteps,
        (pageId && syncedVersion >= 0) ? { pageId, version: syncedVersion } : "skip"
    )

    const sendStepsMutation = useMutation(api.collab.sendSteps)

    // Apply incoming steps from other clients
    useEffect(() => {
        if (!editor || !newSteps || newSteps.length === 0) return
        if (!hasCollabPlugin(editor.state)) {
            console.warn('[Collab] Cannot receive steps - collab plugin not installed')
            return
        }

        try {
            // Parse steps from JSON
            const pmSteps = newSteps.map(s => Step.fromJSON(editor.schema, JSON.parse(s.step)))
            const clientIds = newSteps.map(s => s.clientId)

            // Apply via receiveTransaction
            const tr = receiveTransaction(editor.state, pmSteps, clientIds)
            if (tr) {
                editor.view.dispatch(tr)
                const newVersion = newSteps[newSteps.length - 1].version
                if (process.env.NODE_ENV === 'development') {
                    console.log(`[Collab] Received ${newSteps.length} steps. Version: ${syncedVersion} -> ${newVersion}`)
                }
                setSyncedVersion(newVersion)

                // Clear inFlight if we've caught up
                if (inFlightVersion.current !== null && newVersion >= inFlightVersion.current) {
                    inFlightVersion.current = null
                }
            }
        } catch (err) {
            console.error('[Collab] Error applying received steps:', err)
        }
    }, [editor, newSteps, syncedVersion])

    // Send local changes to server
    const sendLocalSteps = useCallback(() => {
        if (!editor || !pageId || syncedVersion < 0) return
        if (!hasCollabPlugin(editor.state)) return

        const sendable = sendableSteps(editor.state)
        if (!sendable) return

        const { version, steps } = sendable

        // Don't send if we already have this version in flight
        if (inFlightVersion.current === version) return

        inFlightVersion.current = version

        sendStepsMutation({
            pageId,
            clientId: String(clientId),
            steps: steps.map(s => JSON.stringify(s.toJSON())),
            version: version
        }).then((result: any) => {
            if (result?.success === false) {
                if (result.code === "version_mismatch") {
                    console.warn(`[Collab] Version mismatch: client=${version}, server=${result.version}`)
                    // The subscription will bring us the missing steps
                } else {
                    console.error("[Collab] Server rejected steps:", result)
                }
                inFlightVersion.current = null
            }
            // On success, don't clear inFlight - wait for subscription to confirm
        }).catch(err => {
            console.error("[Collab] Network error:", err)
            inFlightVersion.current = null
        })
    }, [editor, pageId, syncedVersion, clientId, sendStepsMutation])

    // Listen for editor updates to send steps
    useEffect(() => {
        if (!editor || syncedVersion < 0) return

        let pendingTimeout: ReturnType<typeof setTimeout> | null = null

        const handleUpdate = () => {
            // Clear any existing pending timeout to avoid stacking
            if (pendingTimeout) {
                clearTimeout(pendingTimeout)
            }
            // Small delay to batch rapid changes
            pendingTimeout = setTimeout(sendLocalSteps, 50)
        }

        editor.on('update', handleUpdate)

        // Also try to send any pending steps immediately
        sendLocalSteps()

        return () => {
            editor.off('update', handleUpdate)
            // Clean up any pending timeout on unmount
            if (pendingTimeout) {
                clearTimeout(pendingTimeout)
            }
        }
    }, [editor, syncedVersion, sendLocalSteps])

    return {
        isReady: syncedVersion >= 0,
        version: syncedVersion
    }
}

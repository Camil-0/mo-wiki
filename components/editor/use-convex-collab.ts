
import { useEffect, useState, useRef, useCallback } from "react"
import { useQuery, useMutation } from "convex/react"
import { api } from "@/convex/_generated/api"
import { Id } from "@/convex/_generated/dataModel"
import { Editor } from "@tiptap/react"
import { sendableSteps, receiveTransaction, getVersion } from "@tiptap/pm/collab"
import { Step } from "@tiptap/pm/transform"
import type { EditorState } from "@tiptap/pm/state"

const COLLAB_PLUGIN_KEY = 'collab$'
const HEALTH_CHECK_INTERVAL = 30000 // 30 seconds
const VERSION_DRIFT_THRESHOLD = 50 // Trigger warning if versions drift this much

// Helper to check if collab plugin is installed
function hasCollabPlugin(state: EditorState): boolean {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return state.plugins.some((p: any) => p.key?.startsWith?.(COLLAB_PLUGIN_KEY))
}

// Type for sendSteps mutation result
interface SendStepsResult {
    success: boolean
    code?: string
    version?: number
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

    // Track pending steps for save coordination
    const hasPendingStepsRef = useRef(false)
    const onStepsConfirmedCallbacks = useRef<Set<() => void>>(new Set())

    const sendStepsMutation = useMutation(api.collab.sendSteps)

    // Send local changes to server - defined first so it can be used in other effects
    const sendLocalSteps = useCallback(() => {
        if (!editor || !pageId || syncedVersion < 0) return
        if (!hasCollabPlugin(editor.state)) return

        const sendable = sendableSteps(editor.state)
        if (!sendable) return

        const { version, steps } = sendable

        // No steps to send - clear pending flag
        if (steps.length === 0) {
            hasPendingStepsRef.current = false
            return
        }

        // Don't send if we already have this version in flight
        if (inFlightVersion.current === version) return

        // Mark as pending before sending
        hasPendingStepsRef.current = true
        inFlightVersion.current = version

        sendStepsMutation({
            pageId,
            clientId: String(clientId),
            steps: steps.map(s => JSON.stringify(s.toJSON())),
            version: version
        }).then((result: SendStepsResult) => {
            if (result?.success === false) {
                if (result.code === "version_mismatch") {
                    console.warn(`[Collab] Version mismatch: client=${version}, server=${result.version}`)
                    // The subscription will bring us the missing steps, which will trigger retry
                } else {
                    console.error("[Collab] Server rejected steps:", result)
                }
                inFlightVersion.current = null
            }
            // On success, don't clear inFlight - wait for subscription to confirm
        }).catch((err: unknown) => {
            console.error("[Collab] Network error:", err)
            inFlightVersion.current = null
        })
    }, [editor, pageId, syncedVersion, clientId, sendStepsMutation])

    // Initialize syncedVersion when editor becomes ready
    useEffect(() => {
        if (editor && pageId && startVersion >= 0 && !isInitialized.current) {
            // Check if collab plugin is actually installed
            if (hasCollabPlugin(editor.state)) {
                // Verify editor version matches expected version
                const editorVersion = getVersion(editor.state)
                if (editorVersion !== startVersion) {
                    console.error(
                        `[Collab] Version mismatch at init: editor=${editorVersion}, expected=${startVersion}. ` +
                        `This may indicate pending steps were not applied correctly.`
                    )
                    // Still initialize but log the discrepancy for debugging
                }
                if (process.env.NODE_ENV === 'development') {
                    console.log(`[Collab] Initialized at version ${startVersion} (editor version: ${editorVersion})`)
                }
                setSyncedVersion(startVersion) // eslint-disable-line react-hooks/set-state-in-effect -- Intentional: sync state with external editor
                isInitialized.current = true
            }
        }
    }, [editor, pageId, startVersion])

    // Reset initialization when pageId changes (navigating to different page)
    useEffect(() => {
        isInitialized.current = false
        setSyncedVersion(-1) // eslint-disable-line react-hooks/set-state-in-effect -- Intentional: reset sync state on page change
    }, [pageId])

    // Subscribe to new steps from server
    const newSteps = useQuery(
        api.collab.getSteps,
        (pageId && syncedVersion >= 0) ? { pageId, version: syncedVersion } : "skip"
    )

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

            // Apply via receiveTransaction (this also rebases any unconfirmed local steps)
            const tr = receiveTransaction(editor.state, pmSteps, clientIds)
            if (tr) {
                editor.view.dispatch(tr)
                const newVersion = newSteps[newSteps.length - 1].version
                if (process.env.NODE_ENV === 'development') {
                    console.log(`[Collab] Received ${newSteps.length} steps. Version: ${syncedVersion} -> ${newVersion}`)
                }
                setSyncedVersion(newVersion) // eslint-disable-line react-hooks/set-state-in-effect -- Intentional: sync state with external subscription

                // Clear pending flag - we've received server confirmation
                hasPendingStepsRef.current = false
                inFlightVersion.current = null

                // Notify all listeners that steps are confirmed
                onStepsConfirmedCallbacks.current.forEach(cb => {
                    try {
                        cb()
                    } catch (err) {
                        console.error('[Collab] Error in onStepsConfirmed callback:', err)
                    }
                })

                // After receiving steps and rebasing, check if we have pending steps to retry
                // Use queueMicrotask to let state settle before checking
                queueMicrotask(() => {
                    const sendable = sendableSteps(editor.state)
                    if (sendable && sendable.steps.length > 0) {
                        if (process.env.NODE_ENV === 'development') {
                            console.log(`[Collab] Retrying ${sendable.steps.length} rebased steps at version ${sendable.version}`)
                        }
                        // Trigger retry by calling sendLocalSteps
                        sendLocalSteps()
                    }
                })
            }
        } catch (err) {
            console.error('[Collab] Error applying received steps:', err)
        }
    }, [editor, newSteps, syncedVersion, sendLocalSteps])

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

    // Health check: periodically verify version consistency
    useEffect(() => {
        if (!editor || !pageId || syncedVersion < 0) return

        const checkHealth = () => {
            if (!hasCollabPlugin(editor.state)) return

            const editorVersion = getVersion(editor.state)
            const drift = Math.abs(editorVersion - syncedVersion)

            if (drift > VERSION_DRIFT_THRESHOLD) {
                console.warn(
                    `[Collab] Version drift detected: editor=${editorVersion}, synced=${syncedVersion}, drift=${drift}. ` +
                    `This may indicate sync issues.`
                )
                // Could trigger a reload here for severe cases
            }

            // Also check for stuck pending steps
            const sendable = sendableSteps(editor.state)
            if (sendable && sendable.steps.length > 0 && inFlightVersion.current === null) {
                if (process.env.NODE_ENV === 'development') {
                    console.log(`[Collab] Health check: found ${sendable.steps.length} unsent steps, triggering send`)
                }
                sendLocalSteps()
            }
        }

        const interval = setInterval(checkHealth, HEALTH_CHECK_INTERVAL)
        return () => clearInterval(interval)
    }, [editor, pageId, syncedVersion, sendLocalSteps])

    return {
        isReady: syncedVersion >= 0,
        version: syncedVersion,
        hasPendingStepsRef,
        onStepsConfirmed: (callback: () => void) => {
            onStepsConfirmedCallbacks.current.add(callback)
            return () => {
                onStepsConfirmedCallbacks.current.delete(callback)
            }
        }
    }
}


import { useEffect, useState, useRef, useMemo } from "react"
import { useQuery, useMutation } from "convex/react"
import { api } from "@/convex/_generated/api"
import { Id } from "@/convex/_generated/dataModel"
import { Editor } from "@tiptap/react"
import { collab, sendableSteps, receiveTransaction, getVersion } from "@tiptap/pm/collab"
import { Step } from "@tiptap/pm/transform"

export function useConvexCollab(editor: Editor | null, pageId: Id<"pages">, clientId: string, initialVersion: number) {
    // Client ID is now passed in, ensuring consistency with the editor instance

    // Track the current version locally to drive the query
    // Initialize directly from the passed safe version
    const [clientVersion, setClientVersion] = useState(initialVersion)

    // 2. Poll/Subscribe for steps newer than our current version
    // Skip if pageId is not defined or if clientVersion is negative (not ready)
    const newSteps = useQuery(api.collab.getSteps,
        (pageId && clientVersion >= 0) ? { pageId, version: clientVersion } : "skip"
    )

    const sendSteps = useMutation(api.collab.sendSteps)
    const inFlightVersion = useRef<number | null>(null)

    // Sync clientVersion if initialVersion changes (e.g. on remount/key change logic)
    useEffect(() => {
        if (initialVersion >= 0 && clientVersion === -1) {
            setClientVersion(initialVersion)
        }
    }, [initialVersion])

    // Receive Steps Effect
    useEffect(() => {
        if (!editor || !newSteps || newSteps.length === 0) return

        // Safety check: Ensure collab plugin is installed before receiving
        const collabPluginKey = 'collab$'
        const hasCollabPlugin = editor.state.plugins.some(p => (p as any).key?.startsWith?.(collabPluginKey))
        if (!hasCollabPlugin) {
            console.warn('[Collab] Cannot receive steps - collab plugin not installed')
            return
        }

        // Apply steps
        const view = editor.view
        const state = editor.state

        // We need to parse the steps from JSON
        const pmSteps = newSteps.map(s => Step.fromJSON(editor.schema, JSON.parse(s.step)))
        const clientIds = newSteps.map(s => s.clientId) // clientId is string/number

        // Dispatch transaction
        try {
            const tr = receiveTransaction(
                state,
                pmSteps,
                clientIds
            )

            if (tr) {
                view.dispatch(tr)
                // Update our local version to the TIP of what we just received
                // The last step's version
                const lastStepVersion = newSteps[newSteps.length - 1].version
                console.log(`[Collab] Applied ${newSteps.length} steps. New Version: ${lastStepVersion}`)
                setClientVersion(lastStepVersion)
            }
        } catch (err) {
            console.error('[Collab] Error receiving transaction:', err)
        }
    }, [editor, newSteps])

    // Send Steps Loop
    useEffect(() => {
        if (!editor || !pageId || clientVersion < 0) return

        const handleUpdate = () => {
            const state = editor.state

            // Safety check: Ensure collab plugin is installed
            // sendableSteps returns undefined if the collab plugin isn't present
            const collabPluginKey = 'collab$'
            const hasCollabPlugin = state.plugins.some(p => (p as any).key?.startsWith?.(collabPluginKey))
            if (!hasCollabPlugin) {
                // Collab plugin not installed yet, skip
                return
            }

            const sendable = sendableSteps(state)

            if (sendable) {
                const { version, steps } = sendable

                // Optimize: If we have an in-flight request for this version, wait.
                // This prevents "Version mismatch" errors from rapid-fire typing.
                if (version === inFlightVersion.current) {
                    return
                }

                inFlightVersion.current = version

                // Send to Convex
                sendSteps({
                    pageId,
                    clientId: String(clientId),
                    steps: steps.map(s => JSON.stringify(s.toJSON())),
                    version: version
                }).then((result: any) => {
                    // Check for logic failure
                    if (result && result.success === false) {
                        if (result.code === "version_mismatch") {
                            console.warn(`[Collab] Mismatch (Client: ${version} vs Server: ${result.version}). Waiting for sync...`)
                            // We don't clear inFlightVersion here; we wait for the sync to update our version
                            // which will naturally change the 'sendable.version' in next update
                        } else {
                            console.error("[Collab] Server rejected steps:", result)
                            inFlightVersion.current = null // Allow retry
                        }
                    }
                    // Success: We DO NOT clear inFlightVersion.
                    // We wait for the 'newSteps' query to return our own steps,
                    // which triggers receiveTransaction, which bumps 'sendable.version'.
                }).catch(err => {
                    console.error("[Collab] Network or System Error:", err)
                    inFlightVersion.current = null // Allow retry on network error
                })
            }
        }

        editor.on('update', handleUpdate)
        // Also fire once immediately in case we have pending steps
        handleUpdate()

        return () => {
            editor.off('update', handleUpdate)
        }
    }, [editor, clientVersion, pageId, clientId, sendSteps])

    return {
        isReady: clientVersion >= 0
    }
}

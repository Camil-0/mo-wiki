import { useEffect, useRef } from "react"
import { useMutation, useQuery } from "convex/react"
import { api } from "@/convex/_generated/api"
import { Id } from "@/convex/_generated/dataModel"

const HEARTBEAT_INTERVAL = 5000 // 5 seconds

interface UsePresenceOptions {
  pageId: Id<"pages"> | undefined
  enabled?: boolean
}

export function usePresence({ pageId, enabled = true }: UsePresenceOptions) {
  const heartbeat = useMutation(api.presence.heartbeat)
  const leave = useMutation(api.presence.leave)
  const intervalRef = useRef<NodeJS.Timeout | null>(null)

  // Get other viewers (reactive query)
  const viewers = useQuery(
    api.presence.getViewers,
    pageId && enabled ? { pageId } : "skip"
  )

  useEffect(() => {
    if (!pageId || !enabled) return

    // Send initial heartbeat
    heartbeat({ pageId })

    // Set up heartbeat interval
    intervalRef.current = setInterval(() => {
      heartbeat({ pageId })
    }, HEARTBEAT_INTERVAL)

    // Cleanup on unmount or when pageId changes
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current)
        intervalRef.current = null
      }
      // Leave the page
      leave({ pageId })
    }
  }, [pageId, enabled, heartbeat, leave])

  // Handle page visibility changes
  useEffect(() => {
    if (!pageId || !enabled) return

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        // Resumed - send heartbeat
        heartbeat({ pageId })
      }
    }

    document.addEventListener("visibilitychange", handleVisibilityChange)
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange)
    }
  }, [pageId, enabled, heartbeat])

  // Handle beforeunload to cleanup
  useEffect(() => {
    if (!pageId || !enabled) return

    const handleBeforeUnload = () => {
      // Try to send leave signal (may not complete)
      leave({ pageId })
    }

    window.addEventListener("beforeunload", handleBeforeUnload)
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload)
    }
  }, [pageId, enabled, leave])

  return {
    viewers: viewers ?? [],
    viewerCount: viewers?.length ?? 0,
  }
}

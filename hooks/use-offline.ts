"use client"

import { useState, useEffect, useCallback } from "react"
import { toast } from "sonner"

interface PendingChange {
  pageId: string
  content: string
  timestamp: number
}

const STORAGE_KEY = "coinestate-wiki-offline-changes"

export function useOffline() {
  const [isOnline, setIsOnline] = useState(true)
  const [pendingChanges, setPendingChanges] = useState<PendingChange[]>([])

  // Initialize online state and load pending changes
  useEffect(() => {
    setIsOnline(navigator.onLine)
    loadPendingChanges()

    const handleOnline = () => {
      setIsOnline(true)
      toast.success("Conexión restaurada", {
        description: "Sincronizando cambios pendientes...",
      })
    }

    const handleOffline = () => {
      setIsOnline(false)
      toast.warning("Sin conexión", {
        description: "Los cambios se guardarán localmente.",
      })
    }

    window.addEventListener("online", handleOnline)
    window.addEventListener("offline", handleOffline)

    return () => {
      window.removeEventListener("online", handleOnline)
      window.removeEventListener("offline", handleOffline)
    }
  }, [])

  const loadPendingChanges = () => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY)
      if (stored) {
        setPendingChanges(JSON.parse(stored))
      }
    } catch (error) {
      console.error("Error loading pending changes:", error)
    }
  }

  const savePendingChange = useCallback((pageId: string, content: string) => {
    const change: PendingChange = {
      pageId,
      content,
      timestamp: Date.now(),
    }

    setPendingChanges((prev) => {
      // Replace existing change for same page or add new one
      const existing = prev.findIndex((c) => c.pageId === pageId)
      const updated =
        existing >= 0
          ? [...prev.slice(0, existing), change, ...prev.slice(existing + 1)]
          : [...prev, change]

      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
      } catch (error) {
        console.error("Error saving to localStorage:", error)
      }

      return updated
    })
  }, [])

  const getPendingChange = useCallback(
    (pageId: string): PendingChange | undefined => {
      return pendingChanges.find((c) => c.pageId === pageId)
    },
    [pendingChanges]
  )

  const removePendingChange = useCallback((pageId: string) => {
    setPendingChanges((prev) => {
      const updated = prev.filter((c) => c.pageId !== pageId)
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
      } catch (error) {
        console.error("Error updating localStorage:", error)
      }
      return updated
    })
  }, [])

  const clearAllPendingChanges = useCallback(() => {
    setPendingChanges([])
    try {
      localStorage.removeItem(STORAGE_KEY)
    } catch (error) {
      console.error("Error clearing localStorage:", error)
    }
  }, [])

  return {
    isOnline,
    pendingChanges,
    savePendingChange,
    getPendingChange,
    removePendingChange,
    clearAllPendingChanges,
    hasPendingChanges: pendingChanges.length > 0,
  }
}

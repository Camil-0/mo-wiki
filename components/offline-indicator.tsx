"use client"

import { useOffline } from "@/hooks/use-offline"
import { IconWifiOff, IconCloud } from "@tabler/icons-react"
import { cn } from "@/lib/utils"

export function OfflineIndicator() {
  const { isOnline, hasPendingChanges } = useOffline()

  if (isOnline && !hasPendingChanges) return null

  return (
    <div
      className={cn(
        "fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium shadow-lg",
        isOnline
          ? "bg-amber-500/10 text-amber-500 border border-amber-500/20"
          : "bg-red-500/10 text-red-500 border border-red-500/20"
      )}
    >
      {isOnline ? (
        <>
          <IconCloud className="size-4 animate-pulse" />
          <span>Sincronizando cambios...</span>
        </>
      ) : (
        <>
          <IconWifiOff className="size-4" />
          <span>Sin conexión - Cambios guardados localmente</span>
        </>
      )}
    </div>
  )
}

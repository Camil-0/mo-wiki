"use client"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"

interface Viewer {
  _id: string
  userId: string
  userName: string
  userAvatar?: string
  lastSeen: number
}

interface ActiveViewersProps {
  viewers: Viewer[]
  className?: string
  maxVisible?: number
}

export function ActiveViewers({
  viewers,
  className,
  maxVisible = 3,
}: ActiveViewersProps) {
  if (viewers.length === 0) return null

  const visibleViewers = viewers.slice(0, maxVisible)
  const remainingCount = viewers.length - maxVisible

  return (
    <TooltipProvider delayDuration={300}>
      <div className={cn("flex items-center", className)}>
        <div className="flex -space-x-2">
          {visibleViewers.map((viewer) => (
            <Tooltip key={viewer._id}>
              <TooltipTrigger asChild>
                <Avatar className="size-7 border-2 border-background ring-0 transition-transform hover:z-10 hover:scale-110">
                  <AvatarImage src={viewer.userAvatar} alt={viewer.userName} />
                  <AvatarFallback className="bg-primary/20 text-[10px] font-medium text-primary">
                    {getInitials(viewer.userName)}
                  </AvatarFallback>
                </Avatar>
              </TooltipTrigger>
              <TooltipContent side="bottom" className="text-xs">
                <p>{viewer.userName}</p>
                <p className="text-muted-foreground">Viendo esta página</p>
              </TooltipContent>
            </Tooltip>
          ))}

          {remainingCount > 0 && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Avatar className="size-7 border-2 border-background">
                  <AvatarFallback className="bg-muted text-[10px] font-medium">
                    +{remainingCount}
                  </AvatarFallback>
                </Avatar>
              </TooltipTrigger>
              <TooltipContent side="bottom" className="text-xs">
                <p>{remainingCount} persona{remainingCount > 1 ? "s" : ""} más</p>
              </TooltipContent>
            </Tooltip>
          )}
        </div>

        <span className="ml-2 text-xs text-muted-foreground">
          {viewers.length === 1
            ? "1 persona viendo"
            : `${viewers.length} personas viendo`}
        </span>
      </div>
    </TooltipProvider>
  )
}

function getInitials(name: string): string {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2)
}

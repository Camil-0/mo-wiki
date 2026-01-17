"use client"

import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"

interface LoadingSkeletonProps {
  variant: "page-header" | "card-grid" | "form" | "page-content" | "sidebar"
  className?: string
}

export function LoadingSkeleton({ variant, className }: LoadingSkeletonProps) {
  switch (variant) {
    case "page-header":
      return (
        <div className={cn("mb-6 flex flex-col gap-4 sm:mb-8 sm:flex-row sm:items-center sm:justify-between", className)}>
          <div className="space-y-2">
            <Skeleton className="h-7 w-40 sm:h-8 sm:w-48" />
            <Skeleton className="h-4 w-56 sm:h-5 sm:w-64" />
          </div>
          <Skeleton className="h-9 w-28 sm:h-10 sm:w-32" />
        </div>
      )

    case "card-grid":
      return (
        <div className={cn("grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3", className)}>
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-28 sm:h-32" />
          ))}
        </div>
      )

    case "form":
      return (
        <div className={cn("space-y-4 sm:space-y-6", className)}>
          <div className="space-y-2">
            <Skeleton className="h-4 w-16" />
            <Skeleton className="h-10" />
          </div>
          <div className="space-y-2">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-10" />
          </div>
          <Skeleton className="h-10 w-full" />
        </div>
      )

    case "page-content":
      return (
        <div className={cn("space-y-4", className)}>
          <div className="flex items-start gap-3 sm:gap-4">
            <Skeleton className="size-12 shrink-0 rounded-lg sm:size-16" />
            <Skeleton className="h-8 flex-1 sm:h-10" />
          </div>
          <Skeleton className="h-8 sm:h-10" />
          <Skeleton className="h-48 sm:h-64" />
        </div>
      )

    case "sidebar":
      return (
        <div className={cn("space-y-1", className)}>
          {[1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-8" />
          ))}
        </div>
      )

    default:
      return null
  }
}

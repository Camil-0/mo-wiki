"use client"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Card, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import Link from "next/link"

interface EmptyStateProps {
  icon: React.ReactNode
  title: string
  description: string
  action?: {
    label: string
    href?: string
    onClick?: () => void
    icon?: React.ReactNode
  }
  className?: string
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <Card className={cn("border-dashed", className)}>
      <CardHeader className="py-8 text-center sm:py-12">
        <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-full bg-primary/10 sm:size-14">
          {icon}
        </div>
        <CardTitle className="text-lg sm:text-xl">{title}</CardTitle>
        <CardDescription className="mx-auto max-w-sm text-sm sm:text-base">
          {description}
        </CardDescription>
        {action && (
          <div className="mt-4 sm:mt-6">
            {action.href ? (
              <Button asChild>
                <Link href={action.href}>
                  {action.icon}
                  {action.label}
                </Link>
              </Button>
            ) : (
              <Button onClick={action.onClick}>
                {action.icon}
                {action.label}
              </Button>
            )}
          </div>
        )}
      </CardHeader>
    </Card>
  )
}

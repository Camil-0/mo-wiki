"use client"

import Link from "next/link"
import { IconArrowLeft } from "@tabler/icons-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

interface BackButtonProps {
  href: string
  label?: string
  className?: string
}

export function BackButton({
  href,
  label = "Volver",
  className,
}: BackButtonProps) {
  return (
    <Button
      variant="ghost"
      asChild
      className={cn("mb-4 sm:mb-6", className)}
    >
      <Link href={href}>
        <IconArrowLeft className="mr-2 size-4" />
        {label}
      </Link>
    </Button>
  )
}

"use client"

import { cn } from "@/lib/utils"

interface IconPickerProps {
  value: string
  onChange: (value: string) => void
  options?: string[]
  disabled?: boolean
  className?: string
}

const DEFAULT_EMOJIS = [
  "📁", "🏠", "💰", "📊", "🏗️",
  "📈", "🎯", "💎", "🔑", "📝",
  "📄", "📋", "📌", "📎", "💡",
]

export function IconPicker({
  value,
  onChange,
  options = DEFAULT_EMOJIS,
  disabled = false,
  className,
}: IconPickerProps) {
  return (
    <div className={cn("flex flex-wrap gap-1.5 sm:gap-2", className)}>
      {options.map((emoji) => (
        <button
          key={emoji}
          type="button"
          onClick={() => onChange(emoji)}
          disabled={disabled}
          className={cn(
            "flex size-9 items-center justify-center rounded-lg border text-lg transition-colors sm:size-10 sm:text-xl",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
            "disabled:cursor-not-allowed disabled:opacity-50",
            value === emoji
              ? "border-primary bg-primary/10"
              : "border-input hover:bg-accent"
          )}
        >
          {emoji}
        </button>
      ))}
    </div>
  )
}

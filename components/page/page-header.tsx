"use client"

import { useState, useRef, useEffect } from "react"
import { useMutation, useQuery } from "convex/react"
import { api } from "@/convex/_generated/api"
import { Id } from "@/convex/_generated/dataModel"
import { IconPhoto, IconStar, IconStarFilled } from "@tabler/icons-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { toast } from "sonner"

const EMOJI_OPTIONS = [
  "📄", "📝", "📋", "📌", "📎",
  "💡", "💰", "💎", "🏠", "🏗️",
  "📊", "📈", "📉", "🎯", "🔑",
  "⚡", "🚀", "✅", "❌", "⚠️",
  "🔍", "🔧", "⚙️", "🛠️", "💻",
]

interface PageHeaderProps {
  pageId: Id<"pages">
  title: string
  icon?: string
  coverImage?: string
  editable?: boolean
}

export function PageHeader({
  pageId,
  title,
  icon,
  coverImage,
  editable = true,
}: PageHeaderProps) {
  const [isEditingTitle, setIsEditingTitle] = useState(false)
  const [editedTitle, setEditedTitle] = useState(title)
  const [showEmojiPicker, setShowEmojiPicker] = useState(false)
  const titleInputRef = useRef<HTMLInputElement>(null)

  const updatePage = useMutation(api.pages.update)
  const toggleFavorite = useMutation(api.favorites.toggle)
  const isFavorite = useQuery(api.favorites.isFavorite, { pageId })

  useEffect(() => {
    setEditedTitle(title)
  }, [title])

  useEffect(() => {
    if (isEditingTitle && titleInputRef.current) {
      titleInputRef.current.focus()
      titleInputRef.current.select()
    }
  }, [isEditingTitle])

  const handleTitleSave = async () => {
    if (editedTitle.trim() && editedTitle !== title) {
      await updatePage({ pageId, title: editedTitle.trim() })
    }
    setIsEditingTitle(false)
  }

  const handleTitleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault()
      handleTitleSave()
    }
    if (e.key === "Escape") {
      setEditedTitle(title)
      setIsEditingTitle(false)
    }
  }

  const handleIconSelect = async (emoji: string) => {
    await updatePage({ pageId, icon: emoji })
    setShowEmojiPicker(false)
  }

  const handleToggleFavorite = async () => {
    try {
      const result = await toggleFavorite({ pageId })
      if (result.isFavorite) {
        toast.success("Agregado a favoritos")
      } else {
        toast.success("Eliminado de favoritos")
      }
    } catch (error) {
      toast.error("Error al actualizar favoritos")
    }
  }

  return (
    <div className="mb-8">
      {/* Cover Image */}
      {coverImage && (
        <div className="relative -mx-8 -mt-8 mb-8 h-48 overflow-hidden">
          <img
            src={coverImage}
            alt="Cover"
            className="size-full object-cover"
          />
          {editable && (
            <div className="absolute bottom-2 right-2">
              <Button variant="secondary" size="sm">
                <IconPhoto className="mr-2 size-4" />
                Cambiar portada
              </Button>
            </div>
          )}
        </div>
      )}

      {/* Icon and Title */}
      <div className="flex items-start gap-4">
        {/* Icon */}
        <div className="relative">
          <button
            onClick={() => editable && setShowEmojiPicker(!showEmojiPicker)}
            className={cn(
              "flex size-16 items-center justify-center rounded-lg text-4xl transition-colors",
              editable && "hover:bg-accent cursor-pointer"
            )}
            disabled={!editable}
          >
            {icon || "📄"}
          </button>

          {showEmojiPicker && (
            <div className="absolute left-0 top-full z-10 mt-2 grid w-64 grid-cols-5 gap-1 rounded-lg border bg-popover p-2 shadow-lg">
              {EMOJI_OPTIONS.map((emoji) => (
                <button
                  key={emoji}
                  onClick={() => handleIconSelect(emoji)}
                  className="flex size-10 items-center justify-center rounded hover:bg-accent text-xl"
                >
                  {emoji}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Title */}
        <div className="flex-1">
          {isEditingTitle ? (
            <input
              ref={titleInputRef}
              type="text"
              value={editedTitle}
              onChange={(e) => setEditedTitle(e.target.value)}
              onBlur={handleTitleSave}
              onKeyDown={handleTitleKeyDown}
              className="w-full bg-transparent text-4xl font-bold tracking-tight outline-none placeholder:text-muted-foreground"
              placeholder="Sin título"
            />
          ) : (
            <h1
              onClick={() => editable && setIsEditingTitle(true)}
              className={cn(
                "text-4xl font-bold tracking-tight",
                editable && "cursor-text hover:bg-accent/50 rounded px-1 -mx-1"
              )}
            >
              {title || "Sin título"}
            </h1>
          )}
        </div>

        {/* Favorite Button */}
        <Button
          variant="ghost"
          size="icon"
          onClick={handleToggleFavorite}
          className={cn(
            "shrink-0 size-10",
            isFavorite && "text-yellow-500 hover:text-yellow-600"
          )}
          title={isFavorite ? "Quitar de favoritos" : "Agregar a favoritos"}
        >
          {isFavorite ? (
            <IconStarFilled className="size-5" />
          ) : (
            <IconStar className="size-5" />
          )}
        </Button>
      </div>
    </div>
  )
}

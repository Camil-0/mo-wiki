"use client"

import Link from "next/link"
import { useParams, useRouter } from "next/navigation"
import {
    IconChevronRight,
    IconFileText,
    IconPlus,
    IconDotsVertical,
    IconTrash,
    IconCopy,
    IconLayoutKanban,
} from "@tabler/icons-react"
import { cn } from "@/lib/utils"
import { Doc, Id } from "@/convex/_generated/dataModel"
import { useState } from "react"
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Button } from "@/components/ui/button"

interface PageItemProps {
    page: Doc<"pages">
    level?: number
    expanded?: boolean
    onExpand?: () => void
    hasChildren?: boolean
    children?: React.ReactNode
    onAddChild?: (parentId: Id<"pages">) => void
    onArchive?: (pageId: Id<"pages">) => void
    onMove?: (pageId: Id<"pages">, targetParentId: Id<"pages"> | undefined) => void
    onDuplicate?: (pageId: Id<"pages">) => void
}

export function PageItem({
    page,
    level = 0,
    expanded,
    onExpand,
    hasChildren,
    children,
    onAddChild,
    onArchive,
    onMove,
    onDuplicate,
}: PageItemProps) {
    const params = useParams()
    const router = useRouter()
    const active = params.slug === page.slug
    const [isDraggingOver, setIsDraggingOver] = useState(false)

    const handleDragStart = (e: React.DragEvent) => {
        e.dataTransfer.setData("pageId", page._id)

        // Create a custom drag image to prevent URL preview
        const dragImage = document.createElement("div")
        dragImage.style.position = "absolute"
        dragImage.style.top = "-1000px"
        dragImage.style.padding = "8px 12px"
        dragImage.style.backgroundColor = "var(--accent)"
        dragImage.style.color = "var(--accent-foreground)"
        dragImage.style.borderRadius = "6px"
        dragImage.style.fontSize = "14px"
        dragImage.style.fontWeight = "500"
        dragImage.style.display = "flex"
        dragImage.style.alignItems = "center"
        dragImage.style.gap = "8px"
        dragImage.style.boxShadow = "0 4px 6px -1px rgb(0 0 0 / 0.1)"

        const icon = document.createElement("span")
        icon.textContent = page.icon || "📄"
        icon.style.fontSize = "16px"

        const title = document.createElement("span")
        title.textContent = page.title

        dragImage.appendChild(icon)
        dragImage.appendChild(title)
        document.body.appendChild(dragImage)

        e.dataTransfer.setDragImage(dragImage, 0, 0)

        // Clean up after drag starts
        setTimeout(() => {
            document.body.removeChild(dragImage)
        }, 0)
    }

    const handleDragOver = (e: React.DragEvent) => {
        e.preventDefault()
        e.stopPropagation()
        setIsDraggingOver(true)
    }

    const handleDragLeave = () => {
        setIsDraggingOver(false)
    }

    const handleDrop = (e: React.DragEvent) => {
        e.preventDefault()
        e.stopPropagation()
        setIsDraggingOver(false)

        const draggedId = e.dataTransfer.getData("pageId") as Id<"pages">
        if (draggedId && draggedId !== page._id) {
            onMove?.(draggedId, page._id)
        }
    }

    return (
        <div className="space-y-1">
            <div
                draggable
                onDragStart={handleDragStart}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                style={{ paddingLeft: `${level * 12 + 12}px` }}
                className={cn(
                    "group relative flex items-center rounded-md py-1.5 px-3 text-sm font-medium transition-all w-[240px] max-w-full overflow-hidden shrink-0",
                    active ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:text-foreground hover:bg-accent/50",
                    isDraggingOver && "bg-primary/10 border-2 border-dashed border-primary"
                )}
            >
                <div className="flex flex-1 items-center min-w-0 gap-2 overflow-hidden shrink-0">
                    {hasChildren ? (
                        <button
                            onClick={(e) => {
                                e.preventDefault()
                                e.stopPropagation()
                                onExpand?.()
                            }}
                            className="rounded-sm p-0.5 hover:bg-muted transition-colors shrink-0"
                        >
                            <IconChevronRight
                                className={cn(
                                    "size-3.5 transition-transform",
                                    expanded && "rotate-90"
                                )}
                            />
                        </button>
                    ) : (
                        <div className="w-4.5 shrink-0" />
                    )}

                    <Link
                        href={`/${params.workspaceSlug}/${page.slug}`}
                        className="flex flex-1 items-center gap-2 min-w-0 overflow-hidden shrink-0"
                    >
                        {page.icon ? (
                            <span className="shrink-0 text-base leading-none">{page.icon}</span>
                        ) : page.type === "board" ? (
                            <IconLayoutKanban className="size-4 shrink-0 text-primary" />
                        ) : (
                            <IconFileText className="size-4 shrink-0 opacity-70" />
                        )}
                        <div className="flex-1 min-w-0 overflow-hidden">
                            <span className="truncate block text-sm font-medium whitespace-nowrap">
                                {page.title}
                            </span>
                        </div>
                    </Link>

                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button
                                variant="ghost"
                                size="icon"
                                className={cn(
                                    "ml-auto shrink-0 size-7 h-7 w-7 p-0 transition-opacity z-10",
                                    active ? "opacity-100 bg-muted-foreground/10" : "opacity-0 group-hover:opacity-100 hover:bg-muted-foreground/15"
                                )}
                                onClick={(e) => {
                                    e.preventDefault()
                                    e.stopPropagation()
                                }}
                            >
                                <IconDotsVertical className="size-4 text-muted-foreground" />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-48" side="right" sideOffset={5}>
                            <DropdownMenuItem
                                onClick={(e) => {
                                    e.preventDefault()
                                    e.stopPropagation()
                                    onAddChild?.(page._id)
                                }}
                            >
                                <IconPlus className="mr-2 size-4" />
                                Nueva sub-página
                            </DropdownMenuItem>
                            <DropdownMenuItem
                                onClick={(e) => {
                                    e.preventDefault()
                                    e.stopPropagation()
                                    onDuplicate?.(page._id)
                                }}
                            >
                                <IconCopy className="mr-2 size-4" />
                                Usar como plantilla
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                                className="text-destructive focus:bg-destructive/10 focus:text-destructive"
                                onClick={(e) => {
                                    e.preventDefault()
                                    e.stopPropagation()
                                    onArchive?.(page._id)
                                }}
                            >
                                <IconTrash className="mr-2 size-4" />
                                Archivar
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>
            </div>
            {expanded && children}
        </div>
    )
}

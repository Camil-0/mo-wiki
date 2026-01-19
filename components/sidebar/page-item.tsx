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
    IconArrowUp,
    IconArrowDown,
    IconCornerDownRight,
    IconCornerUpLeft,
    IconGripVertical,
} from "@tabler/icons-react"
import { cn } from "@/lib/utils"
import { Doc, Id } from "@/convex/_generated/dataModel"
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Button } from "@/components/ui/button"
import { useSortable } from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"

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
    onMoveUp?: (pageId: Id<"pages">) => void
    onMoveDown?: (pageId: Id<"pages">) => void
    onNest?: (pageId: Id<"pages">) => void
    onUnnest?: (pageId: Id<"pages">) => void
    isOver?: boolean
    isFirst?: boolean
    isLast?: boolean
    hasParent?: boolean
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
    onMoveUp,
    onMoveDown,
    onNest,
    onUnnest,
    isOver,
    isFirst,
    isLast,
    hasParent,
}: PageItemProps) {
    const params = useParams()
    const router = useRouter()
    const active = params.slug === page.slug

    const {
        attributes,
        listeners,
        setNodeRef,
        transform,
        transition,
        isDragging,
    } = useSortable({
        id: page._id,
    })

    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.5 : 1,
    }

    return (
        <div ref={setNodeRef} style={style} className="space-y-0.5">
            <div
                style={{ paddingLeft: `${level * 12 + 4}px` }}
                className={cn(
                    "group relative flex items-center rounded-md py-1.5 px-1 text-sm font-medium transition-all duration-200 w-[240px] max-w-full overflow-hidden shrink-0",
                    active ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:text-foreground hover:bg-accent/50",
                    isOver && "bg-primary/10 ring-2 ring-primary ring-dashed",
                    isDragging && "shadow-lg z-50"
                )}
            >
                {/* Drag handle */}
                <button
                    {...attributes}
                    {...listeners}
                    className={cn(
                        "shrink-0 p-0.5 rounded-sm cursor-grab active:cursor-grabbing transition-opacity",
                        "opacity-0 group-hover:opacity-60 hover:!opacity-100 hover:bg-muted"
                    )}
                    onClick={(e) => e.stopPropagation()}
                >
                    <IconGripVertical className="size-3.5 text-muted-foreground" />
                </button>

                <div className="flex flex-1 items-center min-w-0 gap-1.5 overflow-hidden shrink-0">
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
                                    "size-3.5 transition-transform duration-200",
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
                        <DropdownMenuContent align="end" className="w-52" side="right" sideOffset={5}>
                            {/* Move actions - same row */}
                            <div className="flex items-center px-2 py-1.5">
                                <span className="text-sm text-muted-foreground mr-auto">Mover</span>
                                <div className="flex gap-1">
                                    <button
                                        onClick={(e) => {
                                            e.preventDefault()
                                            e.stopPropagation()
                                            onMoveUp?.(page._id)
                                        }}
                                        disabled={isFirst}
                                        className={cn(
                                            "p-1.5 rounded-md hover:bg-accent transition-colors",
                                            isFirst && "opacity-30 cursor-not-allowed hover:bg-transparent"
                                        )}
                                        title="Mover arriba"
                                    >
                                        <IconArrowUp className="size-4" />
                                    </button>
                                    <button
                                        onClick={(e) => {
                                            e.preventDefault()
                                            e.stopPropagation()
                                            onMoveDown?.(page._id)
                                        }}
                                        disabled={isLast}
                                        className={cn(
                                            "p-1.5 rounded-md hover:bg-accent transition-colors",
                                            isLast && "opacity-30 cursor-not-allowed hover:bg-transparent"
                                        )}
                                        title="Mover abajo"
                                    >
                                        <IconArrowDown className="size-4" />
                                    </button>
                                </div>
                            </div>

                            <DropdownMenuSeparator />

                            {/* Nesting actions */}
                            <DropdownMenuItem
                                onClick={(e) => {
                                    e.preventDefault()
                                    e.stopPropagation()
                                    onNest?.(page._id)
                                }}
                                disabled={isFirst}
                            >
                                <IconCornerDownRight className="mr-2 size-4" />
                                Anidar (bajo anterior)
                            </DropdownMenuItem>
                            <DropdownMenuItem
                                onClick={(e) => {
                                    e.preventDefault()
                                    e.stopPropagation()
                                    onUnnest?.(page._id)
                                }}
                                disabled={!hasParent}
                            >
                                <IconCornerUpLeft className="mr-2 size-4" />
                                Subir un nivel
                            </DropdownMenuItem>

                            <DropdownMenuSeparator />

                            {/* Other actions */}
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

            {/* Children with smooth expand animation */}
            <div
                className={cn(
                    "overflow-hidden transition-all duration-200 ease-in-out",
                    expanded ? "max-h-[2000px] opacity-100" : "max-h-0 opacity-0"
                )}
            >
                {expanded && children}
            </div>
        </div>
    )
}

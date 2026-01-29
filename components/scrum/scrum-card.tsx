
import { useSortable } from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import { Id } from "@/convex/_generated/dataModel"
import { cn } from "@/lib/utils"
import { IconClock, IconChecklist, IconDotsVertical } from "@tabler/icons-react"
import { format } from "date-fns"
import { es } from "date-fns/locale"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { ScrumProgressBar } from "./scrum-progress-bar"
import { Button } from "@/components/ui/button"
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { IconTrash, IconCopy, IconArrowRight } from "@tabler/icons-react"
import { useState } from "react"

export interface ScrumCardData {
    _id: Id<"scrumCards">
    title: string
    description?: string
    priority?: "low" | "medium" | "high" | "urgent"
    dueDate?: number
    assignees: string[]
    tags: string[]
    subtaskProgress: number
    stageId: Id<"scrumStages">
}

export interface MemberInfo {
    userId: string
    name?: string
    email?: string
    avatar?: string
}

interface ScrumCardProps {
    card: ScrumCardData
    members?: MemberInfo[]
    onClick?: () => void
    onDelete?: () => void
}

export function ScrumCard({ card, members, onClick, onDelete }: ScrumCardProps) {
    const [showDeleteDialog, setShowDeleteDialog] = useState(false)

    const {
        attributes,
        listeners,
        setNodeRef,
        transform,
        transition,
        isDragging,
    } = useSortable({
        id: card._id,
        data: {
            type: "Card",
            card,
        },
    })

    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
    }

    // Priority colors
    const priorityColor = {
        low: "bg-slate-500",
        medium: "bg-blue-500",
        high: "bg-orange-500",
        urgent: "bg-red-500",
    }

    const priorityLabel = {
        low: "Baja",
        medium: "Media",
        high: "Alta",
        urgent: "Urgente",
    }

    // Format date if exists
    const formattedDate = card.dueDate
        ? format(new Date(card.dueDate), "d MMM", { locale: es })
        : null

    // Check if overdue
    const isOverdue = card.dueDate && card.dueDate < Date.now()

    if (isDragging) {
        return (
            <div
                ref={setNodeRef}
                style={style}
                className="opacity-40 min-h-[80px] rounded-lg border-2 border-dashed border-primary/50 bg-primary/10"
            />
        )
    }

    return (
        <div
            ref={setNodeRef}
            style={style}
            className={cn(
                "group relative flex flex-col rounded-lg border bg-card shadow-sm transition-all hover:border-primary/50 hover:shadow-md overflow-hidden",
            )}
        >
            {/* Drag handle area + click */}
            <div
                {...attributes}
                {...listeners}
                onClick={onClick}
                className="absolute inset-0 cursor-grab active:cursor-grabbing z-0"
            />

            {/* Action buttons - top right */}
            <div className="absolute top-2 right-2 z-10 flex items-center gap-1">
                {/* Delete button */}
                <Button
                    variant="ghost"
                    size="icon"
                    className="size-6 opacity-0 group-hover:opacity-100 transition-opacity text-red-500 hover:text-red-600 hover:bg-red-50"
                    onClick={(e) => {
                        e.stopPropagation()
                        setShowDeleteDialog(true)
                    }}
                >
                    <IconTrash className="size-3.5" />
                </Button>

                {/* Three dots menu */}
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button
                            variant="ghost"
                            size="icon"
                            className="size-6 opacity-0 group-hover:opacity-100 transition-opacity"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <IconDotsVertical className="size-3.5" />
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-48">
                        <DropdownMenuItem onClick={onClick}>
                            <IconArrowRight className="mr-2 size-4" />
                            Abrir detalles
                        </DropdownMenuItem>
                        <DropdownMenuItem>
                            <IconCopy className="mr-2 size-4" />
                            Duplicar
                        </DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
            </div>

            {/* Delete confirmation dialog */}
            <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
                <AlertDialogContent onClick={(e) => e.stopPropagation()}>
                    <AlertDialogHeader>
                        <AlertDialogTitle>¿Eliminar tarjeta?</AlertDialogTitle>
                        <AlertDialogDescription>
                            Esta acción no se puede deshacer. La tarjeta "{card.title}" será eliminada permanentemente.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancelar</AlertDialogCancel>
                        <AlertDialogAction
                            onClick={(e) => {
                                e.stopPropagation()
                                onDelete?.()
                            }}
                            className="bg-red-500 hover:bg-red-600"
                        >
                            Eliminar
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>

            {/* Main content area */}
            <div className="p-3 pb-2 flex flex-col gap-2 min-h-[100px]">
                {/* Title at the top with priority underline */}
                <div className="relative z-10 pointer-events-none">
                    <p className="font-medium text-sm leading-snug break-words pr-8">
                        {card.title}
                    </p>
                    {/* Priority color as underline */}
                    {card.priority && (
                        <div
                            className={cn("h-0.5 w-8 mt-1.5 rounded-full", priorityColor[card.priority])}
                            title={`Prioridad: ${priorityLabel[card.priority]}`}
                        />
                    )}
                </div>

                {/* Description preview - max 2 lines */}
                {card.description && (
                    <p className="text-xs text-muted-foreground line-clamp-2 relative z-10 pointer-events-none">
                        {card.description}
                    </p>
                )}

                {/* Tags */}
                {card.tags.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 relative z-10 pointer-events-none">
                        {card.tags.slice(0, 3).map((tag) => (
                            <div key={tag} className="bg-primary/10 text-primary text-[10px] px-1.5 py-0.5 rounded-sm font-medium">
                                {tag}
                            </div>
                        ))}
                        {card.tags.length > 3 && (
                            <div className="text-muted-foreground text-[10px]">+{card.tags.length - 3}</div>
                        )}
                    </div>
                )}

                {/* Spacer to push footer to bottom */}
                <div className="flex-1" />

                {/* Footer: Assignees on left, Progress on right */}
                <div className="flex items-center justify-between relative z-10 pointer-events-none">
                    {/* Assignees - Bottom Left */}
                    <div className="flex items-center gap-2">
                        {card.assignees.length > 0 && (
                            <div className="flex -space-x-2">
                                {card.assignees.slice(0, 3).map((userId, i) => {
                                    const member = members?.find((m) => m.userId === userId)
                                    const displayName = member?.name || member?.email || userId
                                    const initials = displayName.slice(0, 2).toUpperCase()
                                    return (
                                        <Avatar key={userId + i} className="size-6 border-2 border-card shadow-sm">
                                            {member?.avatar && <AvatarImage src={member.avatar} />}
                                            <AvatarFallback className="text-[9px] bg-primary/20 font-medium">
                                                {initials}
                                            </AvatarFallback>
                                        </Avatar>
                                    )
                                })}
                                {card.assignees.length > 3 && (
                                    <div className="size-6 rounded-full bg-muted border-2 border-card flex items-center justify-center text-[9px] font-medium shadow-sm">
                                        +{card.assignees.length - 3}
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Due date */}
                        {formattedDate && (
                            <div className={cn("flex items-center gap-1 text-xs text-muted-foreground", isOverdue && "text-red-500 font-medium")}>
                                <IconClock className="size-3" />
                                <span>{formattedDate}</span>
                            </div>
                        )}
                    </div>

                    {/* Progress percentage - Bottom Right */}
                    {card.subtaskProgress > 0 && (
                        <div className="flex items-center gap-1 text-xs text-muted-foreground">
                            <IconChecklist className="size-3" />
                            <span>{card.subtaskProgress}%</span>
                        </div>
                    )}
                </div>
            </div>

            {/* Progress bar at the very bottom as a border */}
            {card.subtaskProgress > 0 && (
                <div className="relative h-0.5 w-full">
                    <ScrumProgressBar progress={card.subtaskProgress} className="rounded-none" />
                </div>
            )}
        </div>
    )
}

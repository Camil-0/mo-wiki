
"use client"

import { useState, useEffect, useRef, useCallback } from "react"
import { useMutation, useQuery } from "convex/react"
import { api } from "@/convex/_generated/api"
import { Id } from "@/convex/_generated/dataModel"
import { Dialog, DialogContent, DialogHeader } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { Label } from "@/components/ui/label"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select"
import {
    Command,
    CommandEmpty,
    CommandGroup,
    CommandInput,
    CommandItem,
    CommandList,
} from "@/components/ui/command"
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from "@/components/ui/popover"
import {
    IconPlus,
    IconX,
    IconCalendar,
    IconFlag,
    IconUsers,
    IconTag,
    IconAlignLeft,
    IconChecklist,
    IconUserPlus
} from "@tabler/icons-react"
import { ScrumProgressBar } from "./scrum-progress-bar"
import { cn } from "@/lib/utils"

// Type for workspace members returned by getMembers query
interface WorkspaceMember {
    _id: Id<"workspaceMembers"> | Id<"invitations">
    userId: string
    name?: string
    username?: string
    email?: string
    avatar?: string
    isPending: boolean
    role: "owner" | "editor" | "viewer"
}

// Type for subtasks
interface Subtask {
    _id: Id<"scrumSubtasks">
    title: string
    isCompleted: boolean
    order: number
}

interface ScrumCardDetailProps {
    cardId: Id<"scrumCards"> | null
    workspaceId?: Id<"workspaces">
    isOpen: boolean
    onClose: () => void
    existingTags?: string[]
}

export function ScrumCardDetail({ cardId, workspaceId, isOpen, onClose, existingTags = [] }: ScrumCardDetailProps) {
    const card = useQuery(api.scrum.getCard, cardId ? { cardId } : "skip")
    const subtasks = useQuery(api.scrum.getSubtasks, cardId ? { cardId } : "skip")
    const members = useQuery(api.workspaces.getMembers, workspaceId ? { workspaceId } : "skip")

    const updateCard = useMutation(api.scrum.updateCard)
    const createSubtask = useMutation(api.scrum.createSubtask)
    const toggleSubtask = useMutation(api.scrum.toggleSubtask)
    const deleteSubtask = useMutation(api.scrum.deleteSubtask)

    const [newSubtaskTitle, setNewSubtaskTitle] = useState("")
    const [tagPopoverOpen, setTagPopoverOpen] = useState(false)
    const [assigneePopoverOpen, setAssigneePopoverOpen] = useState(false)
    const [description, setDescription] = useState("")

    // Ref to track the latest description for saving
    const descriptionRef = useRef(description)
    const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null)
    const lastSavedDescriptionRef = useRef<string>("")

    // Keep ref in sync with state
    useEffect(() => {
        descriptionRef.current = description
    }, [description])

    // Reset all local state when switching to a different card
    useEffect(() => {
        // Clear any pending save
        if (saveTimeoutRef.current) {
            clearTimeout(saveTimeoutRef.current)
            saveTimeoutRef.current = null
        }
        setDescription("")
        lastSavedDescriptionRef.current = ""
        setNewSubtaskTitle("")
    }, [cardId])

    // Sync description from server when card data loads/changes
    useEffect(() => {
        if (card) {
            const serverDesc = card.description ?? ""
            setDescription(serverDesc)
            lastSavedDescriptionRef.current = serverDesc
        }
    }, [card?._id]) // Only sync when card ID changes, not on every card update

    // Debounced save function
    const saveDescription = useCallback(async (desc: string) => {
        if (!cardId) return
        if (desc === lastSavedDescriptionRef.current) return

        try {
            await updateCard({ cardId, description: desc })
            lastSavedDescriptionRef.current = desc
        } catch (error) {
            console.error("Error saving description:", error)
        }
    }, [cardId, updateCard])

    // Handle description change with debounced auto-save
    const handleDescriptionChange = (newDescription: string) => {
        setDescription(newDescription)

        // Clear previous timeout
        if (saveTimeoutRef.current) {
            clearTimeout(saveTimeoutRef.current)
        }

        // Set new timeout to save after 500ms of no typing
        saveTimeoutRef.current = setTimeout(() => {
            saveDescription(newDescription)
        }, 500)
    }

    // Handle dialog close - save immediately if there are pending changes
    const handleDialogClose = async () => {
        // Clear any pending timeout
        if (saveTimeoutRef.current) {
            clearTimeout(saveTimeoutRef.current)
            saveTimeoutRef.current = null
        }
        // Save immediately if changed
        if (descriptionRef.current !== lastSavedDescriptionRef.current) {
            await saveDescription(descriptionRef.current)
        }
        onClose()
    }

    // Cleanup timeout on unmount
    useEffect(() => {
        return () => {
            if (saveTimeoutRef.current) {
                clearTimeout(saveTimeoutRef.current)
            }
        }
    }, [])

    if (!isOpen || !cardId) return null
    if (card === undefined) return null // Loading

    const handleAddSubtask = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!newSubtaskTitle.trim()) return
        await createSubtask({ cardId, title: newSubtaskTitle })
        setNewSubtaskTitle("")
    }

    const priorityOptions = [
        { value: "low", label: "Baja", color: "bg-slate-500" },
        { value: "medium", label: "Media", color: "bg-blue-500" },
        { value: "high", label: "Alta", color: "bg-orange-500" },
        { value: "urgent", label: "Urgente", color: "bg-red-500" },
    ]

    return (
        <Dialog open={isOpen} onOpenChange={(open) => !open && handleDialogClose()}>
            <DialogContent className="max-w-2xl max-h-[85vh] overflow-hidden flex flex-col p-0">
                {/* Header */}
                <DialogHeader className="px-6 pt-6 pb-4 border-b shrink-0">
                    <div className="flex items-start gap-4">
                        <div className="flex-1">
                            <Input
                                defaultValue={card?.title}
                                className="text-xl font-bold border-none shadow-none focus-visible:ring-0 p-0 h-auto bg-transparent"
                                onBlur={(e) => updateCard({ cardId, title: e.target.value })}
                            />
                            <p className="text-sm text-muted-foreground mt-1">
                                Haz clic en cualquier campo para editar
                            </p>
                        </div>
                    </div>
                </DialogHeader>

                {/* Content - Scrollable */}
                <div className="flex-1 overflow-y-auto px-6 py-4 sidebar-scroll">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        {/* Main Content - Left 2/3 */}
                        <div className="md:col-span-2 space-y-6">
                            {/* Description */}
                            <div className="space-y-2">
                                <div className="flex items-center gap-2 text-sm font-medium">
                                    <IconAlignLeft className="size-4 text-muted-foreground" />
                                    Descripción
                                </div>
                                <Textarea
                                    value={description}
                                    onChange={(e) => handleDescriptionChange(e.target.value)}
                                    placeholder="Añade una descripción más detallada..."
                                    className="min-h-[120px] resize-none"
                                />
                            </div>

                            {/* Subtasks */}
                            <div className="space-y-3">
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-2 text-sm font-medium">
                                        <IconChecklist className="size-4 text-muted-foreground" />
                                        Subtareas
                                    </div>
                                    <span className="text-xs text-muted-foreground">
                                        {card?.subtaskProgress || 0}% completado
                                    </span>
                                </div>

                                <ScrumProgressBar progress={card?.subtaskProgress || 0} />

                                <div className="space-y-2 mt-3">
                                    {subtasks?.map((subtask: Subtask) => (
                                        <div key={subtask._id} className="flex items-center gap-3 group py-1">
                                            <input
                                                type="checkbox"
                                                checked={subtask.isCompleted}
                                                onChange={() => toggleSubtask({ subtaskId: subtask._id })}
                                                className="size-4 rounded border-2 border-muted-foreground/30 checked:bg-primary checked:border-primary cursor-pointer"
                                            />
                                            <span className={cn(
                                                "flex-1 text-sm",
                                                subtask.isCompleted && "line-through text-muted-foreground"
                                            )}>
                                                {subtask.title}
                                            </span>
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                className="size-6 opacity-0 group-hover:opacity-100"
                                                onClick={() => deleteSubtask({ subtaskId: subtask._id })}
                                            >
                                                <IconX className="size-3" />
                                            </Button>
                                        </div>
                                    ))}

                                    <form onSubmit={handleAddSubtask} className="flex items-center gap-3 mt-2">
                                        <div className="size-4 rounded border-2 border-dashed border-muted-foreground/30" />
                                        <Input
                                            value={newSubtaskTitle}
                                            onChange={(e) => setNewSubtaskTitle(e.target.value)}
                                            placeholder="Añadir subtarea..."
                                            className="h-8 text-sm border-none shadow-none focus-visible:ring-0 px-0 bg-transparent"
                                        />
                                    </form>
                                </div>
                            </div>
                        </div>

                        {/* Sidebar - Right 1/3 */}
                        <div className="space-y-4">
                            {/* Priority */}
                            <div className="space-y-2">
                                <Label className="flex items-center gap-2 text-xs text-muted-foreground">
                                    <IconFlag className="size-3.5" />
                                    Prioridad
                                </Label>
                                <Select
                                    value={card?.priority || ""}
                                    onValueChange={(value: "low" | "medium" | "high" | "urgent") => updateCard({ cardId, priority: value })}
                                >
                                    <SelectTrigger className="h-9">
                                        <SelectValue placeholder="Sin prioridad" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {priorityOptions.map((opt) => (
                                            <SelectItem key={opt.value} value={opt.value}>
                                                <div className="flex items-center gap-2">
                                                    <div className={cn("size-2 rounded-full", opt.color)} />
                                                    {opt.label}
                                                </div>
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>

                            {/* Due Date */}
                            <div className="space-y-2">
                                <Label className="flex items-center gap-2 text-xs text-muted-foreground">
                                    <IconCalendar className="size-3.5" />
                                    Fecha límite
                                </Label>
                                <Input
                                    type="date"
                                    className="h-9"
                                    defaultValue={card?.dueDate ? new Date(card.dueDate).toISOString().split('T')[0] : ""}
                                    onChange={(e) => {
                                        const date = e.target.value ? new Date(e.target.value).getTime() : undefined
                                        updateCard({ cardId, dueDate: date })
                                    }}
                                />
                            </div>

                            {/* Tags */}
                            <div className="space-y-3">
                                <Label className="flex items-center gap-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                                    <IconTag className="size-3.5" />
                                    Etiquetas
                                </Label>
                                <div className="flex flex-wrap gap-2">
                                    {card?.tags?.map((tag: string) => (
                                        <Badge key={tag} variant="secondary" className="text-xs px-2 py-1 gap-1 hover:bg-secondary/80">
                                            {tag}
                                            <button
                                                onClick={() => {
                                                    const newTags = card.tags.filter((t: string) => t !== tag)
                                                    updateCard({ cardId, tags: newTags })
                                                }}
                                                className="ml-1 text-muted-foreground hover:text-red-500 transition-colors"
                                            >
                                                <IconX className="size-3" />
                                            </button>
                                        </Badge>
                                    ))}

                                    <Popover open={tagPopoverOpen} onOpenChange={setTagPopoverOpen}>
                                        <PopoverTrigger asChild>
                                            <Button variant="outline" size="sm" className="h-7 text-xs px-2 border-dashed text-muted-foreground hover:text-foreground">
                                                <IconPlus className="mr-1 size-3" />
                                                Añadir
                                            </Button>
                                        </PopoverTrigger>
                                        <PopoverContent className="w-60 p-2" align="start">
                                            <div className="space-y-2">
                                                <h4 className="font-medium leading-none text-sm">Etiquetas</h4>
                                                <p className="text-xs text-muted-foreground">Selecciona o crea una etiqueta.</p>
                                                <Command>
                                                    <CommandInput placeholder="Buscar..." />
                                                    <CommandList>
                                                        <CommandEmpty className="py-2 text-center text-xs text-muted-foreground">
                                                            No encontrado. Crea una nueva abajo.
                                                        </CommandEmpty>
                                                        <CommandGroup heading="Sugerencias">
                                                            {existingTags
                                                                .filter(t => !card?.tags?.includes(t))
                                                                .map(tag => (
                                                                    <CommandItem
                                                                        key={tag}
                                                                        value={tag}
                                                                        onSelect={() => {
                                                                            updateCard({ cardId, tags: [...(card?.tags || []), tag] })
                                                                            setTagPopoverOpen(false)
                                                                        }}
                                                                        className="cursor-pointer"
                                                                    >
                                                                        <IconTag className="mr-2 size-3 opacity-50" />
                                                                        {tag}
                                                                    </CommandItem>
                                                                ))}
                                                        </CommandGroup>
                                                    </CommandList>
                                                </Command>

                                                <Separator />

                                                <form
                                                    onSubmit={(e) => {
                                                        e.preventDefault();
                                                        const form = e.target as HTMLFormElement;
                                                        const input = form.elements.namedItem('tag') as HTMLInputElement;
                                                        const val = input.value.trim();
                                                        if (val && !card?.tags?.includes(val)) {
                                                            updateCard({ cardId, tags: [...(card?.tags || []), val] });
                                                            input.value = '';
                                                            setTagPopoverOpen(false)
                                                        }
                                                    }}
                                                    className="flex gap-2 pt-1"
                                                >
                                                    <Input
                                                        name="tag"
                                                        placeholder="Nueva etiqueta..."
                                                        className="h-8 text-xs bg-muted/50 focus-visible:bg-background"
                                                        autoComplete="off"
                                                    />
                                                    <Button type="submit" size="sm" className="h-8 text-xs px-3">Ok</Button>
                                                </form>
                                            </div>
                                        </PopoverContent>
                                    </Popover>
                                </div>
                            </div>

                            {/* Assignees */}
                            <div className="space-y-2">
                                <Label className="flex items-center gap-2 text-xs text-muted-foreground">
                                    <IconUsers className="size-3.5" />
                                    Asignados
                                </Label>
                                <div className="flex flex-wrap gap-1.5">
                                    {card?.assignees?.map((assigneeId: string) => {
                                        const member = (members as WorkspaceMember[] | undefined)?.find((m) => m.userId === assigneeId)
                                        return (
                                            <Badge key={assigneeId} variant="outline" className="text-xs gap-1 pr-1">
                                                <Avatar className="size-4">
                                                    <AvatarImage src={member?.avatar} />
                                                    <AvatarFallback className="text-[8px]">
                                                        {(member?.name || member?.email || assigneeId).slice(0, 2).toUpperCase()}
                                                    </AvatarFallback>
                                                </Avatar>
                                                {member?.name || member?.email?.split("@")[0] || assigneeId.slice(0, 8)}
                                                <button
                                                    onClick={() => {
                                                        const newAssignees = card.assignees.filter((u: string) => u !== assigneeId)
                                                        updateCard({ cardId, assignees: newAssignees })
                                                    }}
                                                    className="ml-0.5 hover:text-red-500"
                                                >
                                                    <IconX className="size-2.5" />
                                                </button>
                                            </Badge>
                                        )
                                    })}
                                </div>

                                {/* Member Selection Popover */}
                                <Popover open={assigneePopoverOpen} onOpenChange={setAssigneePopoverOpen}>
                                    <PopoverTrigger asChild>
                                        <Button variant="outline" size="sm" className="w-full justify-start h-8 text-xs">
                                            <IconUserPlus className="mr-2 size-3.5" />
                                            Añadir persona
                                        </Button>
                                    </PopoverTrigger>
                                    <PopoverContent className="w-64 p-0" align="start">
                                        <Command>
                                            <CommandInput placeholder="Buscar miembro..." />
                                            <CommandList>
                                                <CommandEmpty>No se encontraron miembros.</CommandEmpty>
                                                <CommandGroup>
                                                    {(members as WorkspaceMember[] | undefined)
                                                    ?.filter((m) => !m.isPending && !card?.assignees?.includes(m.userId))
                                                    .map((member) => (
                                                        <CommandItem
                                                            key={member.userId}
                                                            value={member.name || member.email || member.userId}
                                                            onSelect={() => {
                                                                updateCard({
                                                                    cardId,
                                                                    assignees: [...(card?.assignees || []), member.userId]
                                                                })
                                                                setAssigneePopoverOpen(false)
                                                            }}
                                                            className="flex items-center gap-2 cursor-pointer"
                                                        >
                                                            <Avatar className="size-6">
                                                                <AvatarImage src={member.avatar} />
                                                                <AvatarFallback className="text-[10px]">
                                                                    {(member.name || member.email || "U").slice(0, 2).toUpperCase()}
                                                                </AvatarFallback>
                                                            </Avatar>
                                                            <div className="flex flex-col">
                                                                <span className="text-sm font-medium">
                                                                    {member.name || member.username || member.email?.split("@")[0] || "Usuario"}
                                                                </span>
                                                                {member.username ? (
                                                                    <span className="text-xs text-muted-foreground">
                                                                        @{member.username}
                                                                    </span>
                                                                ) : member.email && (
                                                                    <span className="text-xs text-muted-foreground">
                                                                        {member.email}
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </CommandItem>
                                                    ))}
                                                </CommandGroup>
                                            </CommandList>
                                        </Command>
                                    </PopoverContent>
                                </Popover>
                            </div>
                        </div>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    )
}

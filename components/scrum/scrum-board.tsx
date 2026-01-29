
"use client"

import { useState, useMemo } from "react"
import {
    DndContext,
    DragOverlay,
    useSensor,
    useSensors,
    PointerSensor,
    KeyboardSensor,
    DragStartEvent,
    DragEndEvent,
    DragOverEvent,
    closestCorners,
} from "@dnd-kit/core"
import {
    SortableContext,
    sortableKeyboardCoordinates,
    horizontalListSortingStrategy,
} from "@dnd-kit/sortable"
import { Id } from "@/convex/_generated/dataModel"
import { ScrumStage } from "./scrum-stage"
import { ScrumCard } from "./scrum-card"
import { createPortal } from "react-dom"
import { useMutation, useQuery } from "convex/react"
import { api } from "@/convex/_generated/api"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
    Dialog,
    DialogContent,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog"
import { IconPlus, IconSearch, IconSortAscending, IconFilter, IconCheck } from "@tabler/icons-react"
import { ScrumCardDetail } from "./scrum-card-detail"
import { toast } from "sonner"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Command, CommandGroup, CommandItem, CommandList } from "@/components/ui/command"

import { cn } from "@/lib/utils"

interface ScrumBoardProps {
    boardId: Id<"scrumBoards">
}

export function ScrumBoard({ boardId }: ScrumBoardProps) {
    // --- Data Fetching ---
    const board = useQuery(api.scrum.getBoard, { boardId })
    const stages = useQuery(api.scrum.getStages, { boardId })
    const cardsRaw = useQuery(api.scrum.getCards, { boardId })
    const membersRaw = useQuery(
        api.workspaces.getMembers,
        board?.workspaceId ? { workspaceId: board.workspaceId } : "skip"
    )
    const members = useMemo(
        () =>
            membersRaw
                ?.filter((m: any) => !m.isPending)
                .map((m: any) => ({
                    userId: m.userId,
                    name: m.name,
                    email: m.email,
                    avatar: m.avatar,
                })) ?? [],
        [membersRaw]
    )

    // --- Mutations ---
    const moveCardMutation = useMutation(api.scrum.moveCard)
    const reorderCardsMutation = useMutation(api.scrum.reorderCards)
    const reorderStagesMutation = useMutation(api.scrum.updateStageOrder)
    const createCardMutation = useMutation(api.scrum.createCard)
    const deleteCardMutation = useMutation(api.scrum.deleteCard)
    const createStageMutation = useMutation(api.scrum.createStage)
    const updateStageMutation = useMutation(api.scrum.updateStage)
    const deleteStageMutation = useMutation(api.scrum.deleteStage)

    // --- Local State ---
    const [activeId, setActiveId] = useState<string | null>(null)
    const [selectedCardId, setSelectedCardId] = useState<Id<"scrumCards"> | null>(null)

    // Filter & Sort State
    const [searchQuery, setSearchQuery] = useState("")
    const [sortBy, setSortBy] = useState<"order" | "priority" | "date">("order")
    const [filterTags, setFilterTags] = useState<string[]>([])

    // Add card dialog state
    const [addCardDialogOpen, setAddCardDialogOpen] = useState(false)
    const [addCardStageId, setAddCardStageId] = useState<Id<"scrumStages"> | null>(null)
    const [newCardTitle, setNewCardTitle] = useState("")
    const [isCreatingCard, setIsCreatingCard] = useState(false)

    // Add stage dialog state
    const [addStageDialogOpen, setAddStageDialogOpen] = useState(false)
    const [newStageName, setNewStageName] = useState("")
    const [newStageColor, setNewStageColor] = useState("#64748b")
    const [isCreatingStage, setIsCreatingStage] = useState(false)
    const [insertStageAtIndex, setInsertStageAtIndex] = useState<number | null>(null)
    const [hoverInsertIndex, setHoverInsertIndex] = useState<number | null>(null)

    // Extract all unique tags for filter and suggestions
    const allTags = useMemo(() => {
        if (!cardsRaw) return []
        const tags = new Set<string>()
        cardsRaw.forEach(card => card.tags?.forEach((t: string) => tags.add(t)))
        return Array.from(tags).sort()
    }, [cardsRaw])

    // Group cards by stage with filtering and sorting
    const cardsByStage = useMemo(() => {
        if (!cardsRaw) return {} as Record<string, typeof cardsRaw>

        let processedCards = [...cardsRaw]

        // 1. Filter
        if (searchQuery) {
            const query = searchQuery.toLowerCase()
            processedCards = processedCards.filter(c =>
                c.title.toLowerCase().includes(query) ||
                c.description?.toLowerCase().includes(query)
            )
        }

        if (filterTags.length > 0) {
            processedCards = processedCards.filter(c =>
                c.tags?.some((t: string) => filterTags.includes(t))
            )
        }

        // 2. Group
        const grouped: Record<string, typeof cardsRaw> = {}
        for (const card of processedCards) {
            const key = card.stageId
            if (!grouped[key]) grouped[key] = []
            grouped[key].push(card)
        }

        // 3. Sort
        Object.keys(grouped).forEach(key => {
            grouped[key].sort((a: any, b: any) => {
                if (sortBy === "priority") {
                    const priorities = { urgent: 0, high: 1, medium: 2, low: 3 }
                    const pA = priorities[a.priority as keyof typeof priorities] ?? 4
                    const pB = priorities[b.priority as keyof typeof priorities] ?? 4
                    return pA - pB
                }
                if (sortBy === "date") {
                    return (a.dueDate || Infinity) - (b.dueDate || Infinity)
                }
                // default to order
                return a.order - b.order
            })
        })
        return grouped
    }, [cardsRaw, searchQuery, sortBy, filterTags])

    const sensors = useSensors(
        useSensor(PointerSensor, {
            activationConstraint: {
                distance: 5
            }
        }),
        useSensor(KeyboardSensor, {
            coordinateGetter: sortableKeyboardCoordinates,
        })
    )

    // --- Handlers ---

    function onDragStart(event: DragStartEvent) {
        setActiveId(event.active.id as string)
    }

    function onDragOver(event: DragOverEvent) {
        const { active, over } = event
        if (!over || !stages || !cardsRaw) return

        const activeIdVal = active.id as string
        const overIdVal = over.id as string

        const activeCard = cardsRaw.find(c => c._id === activeIdVal)
        if (!activeCard) return

        const overCard = cardsRaw.find(c => c._id === overIdVal)
        const overStage = stages.find(s => s._id === overIdVal)

        if (overCard && activeCard.stageId !== overCard.stageId) {
            // Moving to a different stage (over a card)
        } else if (overStage && activeCard.stageId !== overStage._id) {
            // Moving to a different stage (over the stage itself)
        }
    }

    async function onDragEnd(event: DragEndEvent) {
        setActiveId(null)
        const { active, over } = event
        if (!over || !stages || !cardsRaw) return

        const activeIdVal = active.id as string
        const overIdVal = over.id as string

        const activeCard = cardsRaw.find(c => c._id === activeIdVal)

        if (activeCard) {
            const overCard = cardsRaw.find(c => c._id === overIdVal)
            const overStage = stages.find(s => s._id === overIdVal)

            const newStageId = overCard ? overCard.stageId : (overStage ? overStage._id : activeCard.stageId)

            if (activeCard.stageId !== newStageId || overCard) {
                await moveCardMutation({
                    cardId: activeCard._id as Id<"scrumCards">,
                    newStageId: newStageId,
                    newOrder: 9999
                })
            }
        }
    }

    // Add Card Handler with Dialog
    const handleOpenAddCard = (stageId: Id<"scrumStages">) => {
        setAddCardStageId(stageId)
        setNewCardTitle("")
        setAddCardDialogOpen(true)
    }

    const handleCreateCard = async () => {
        if (!newCardTitle.trim() || !addCardStageId) {
            toast.error("Por favor ingresa un título")
            return
        }

        setIsCreatingCard(true)
        try {
            await createCardMutation({
                boardId,
                stageId: addCardStageId,
                title: newCardTitle,
                assignees: [],
                tags: []
            })
            setAddCardDialogOpen(false)
            setNewCardTitle("")
            toast.success("Tarjeta creada")
        } catch (error) {
            console.error("Error creating card:", error)
            toast.error("Error al crear la tarjeta")
        } finally {
            setIsCreatingCard(false)
        }
    }

    const handleDeleteCard = async (cardId: Id<"scrumCards">) => {
        try {
            await deleteCardMutation({ cardId })
            toast.success("Tarjeta eliminada")
        } catch (error) {
            console.error("Error deleting card:", error)
            toast.error("Error al eliminar la tarjeta")
        }
    }

    // Stage Handlers
    const handleOpenAddStage = (atIndex?: number) => {
        setInsertStageAtIndex(atIndex ?? null)
        setNewStageName("")
        setNewStageColor("#64748b")
        setAddStageDialogOpen(true)
    }

    const handleCreateStage = async () => {
        if (!newStageName.trim()) {
            toast.error("Por favor ingresa un nombre")
            return
        }

        setIsCreatingStage(true)
        try {
            const newStageId = await createStageMutation({
                boardId,
                name: newStageName,
                color: newStageColor
            })

            // If inserting at a specific index, reorder stages
            if (insertStageAtIndex !== null && stages) {
                const newStageIds = [...stages.map(s => s._id)]
                // The new stage is added at the end, we need to move it to the correct position
                newStageIds.splice(newStageIds.length - 1, 1) // Remove from end
                newStageIds.splice(insertStageAtIndex, 0, newStageId) // Insert at position
                await reorderStagesMutation({ boardId, stageIds: newStageIds })
            }

            setAddStageDialogOpen(false)
            setNewStageName("")
            setInsertStageAtIndex(null)
            toast.success("Columna creada")
        } catch (error) {
            console.error("Error creating stage:", error)
            toast.error("Error al crear la columna")
        } finally {
            setIsCreatingStage(false)
        }
    }

    const handleUpdateStage = async (stageId: Id<"scrumStages">, name?: string, color?: string) => {
        try {
            await updateStageMutation({ stageId, name, color })
        } catch (error) {
            console.error("Error updating stage:", error)
            toast.error("Error al actualizar la columna")
        }
    }

    const handleDeleteStage = async (stageId: Id<"scrumStages">) => {
        try {
            await deleteStageMutation({ stageId })
            toast.success("Columna eliminada")
        } catch (error) {
            console.error("Error deleting stage:", error)
            toast.error("Error al eliminar la columna")
        }
    }

    if (!board || !stages) return <div className="p-10">Cargando tablero...</div>

    return (
        <div className="flex h-full flex-col">
            {/* Toolbar */}
            <div className="h-14 px-6 border-b flex items-center gap-3 shrink-0 bg-background/50 backdrop-blur-sm">
                <div className="relative flex-1 max-w-sm">
                    <IconSearch className="absolute left-2.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                    <Input
                        placeholder="Filtrar tarjetas..."
                        className="pl-9 h-9 bg-background/50"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                    />
                </div>

                <div className="flex items-center gap-2 ml-auto">
                    {/* Filter Tags */}
                    {allTags.length > 0 && (
                        <Popover>
                            <PopoverTrigger asChild>
                                <Button variant="outline" size="sm" className={cn("h-9 border-dashed", filterTags.length > 0 && "bg-secondary")}>
                                    <IconFilter className="mr-2 size-3.5" />
                                    Etiquetas
                                    {filterTags.length > 0 && (
                                        <span className="ml-1.5 flex size-5 items-center justify-center rounded-full bg-primary/10 text-xs font-medium text-primary">
                                            {filterTags.length}
                                        </span>
                                    )}
                                </Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-[200px] p-0" align="end">
                                <Command>
                                    <CommandList>
                                        <CommandGroup>
                                            {allTags.map((tag) => (
                                                <CommandItem
                                                    key={tag}
                                                    onSelect={() => {
                                                        if (filterTags.includes(tag)) {
                                                            setFilterTags(filterTags.filter(t => t !== tag))
                                                        } else {
                                                            setFilterTags([...filterTags, tag])
                                                        }
                                                    }}
                                                >
                                                    <div className={cn(
                                                        "mr-2 flex h-4 w-4 items-center justify-center rounded-sm border border-primary",
                                                        filterTags.includes(tag)
                                                            ? "bg-primary text-primary-foreground"
                                                            : "opacity-50 [&_svg]:invisible"
                                                    )}>
                                                        <IconCheck className={cn("h-4 w-4")} />
                                                    </div>
                                                    <span>{tag}</span>
                                                </CommandItem>
                                            ))}
                                        </CommandGroup>
                                    </CommandList>
                                </Command>
                            </PopoverContent>
                        </Popover>
                    )}

                    {/* Sort */}
                    <Popover>
                        <PopoverTrigger asChild>
                            <Button variant="outline" size="sm" className="h-9">
                                <IconSortAscending className="mr-2 size-3.5" />
                                Orden
                            </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-[180px] p-0" align="end">
                            <Command>
                                <CommandList>
                                    <CommandGroup>
                                        <CommandItem onSelect={() => setSortBy("order")}>
                                            {sortBy === "order" && <IconCheck className="mr-2 size-4" />}
                                            <span className={sortBy !== "order" ? "ml-6" : ""}>Manual (Tablero)</span>
                                        </CommandItem>
                                        <CommandItem onSelect={() => setSortBy("priority")}>
                                            {sortBy === "priority" && <IconCheck className="mr-2 size-4" />}
                                            <span className={sortBy !== "priority" ? "ml-6" : ""}>Prioridad</span>
                                        </CommandItem>
                                        <CommandItem onSelect={() => setSortBy("date")}>
                                            {sortBy === "date" && <IconCheck className="mr-2 size-4" />}
                                            <span className={sortBy !== "date" ? "ml-6" : ""}>Fecha límite</span>
                                        </CommandItem>
                                    </CommandGroup>
                                </CommandList>
                            </Command>
                        </PopoverContent>
                    </Popover>
                </div>
            </div>

            {/* Board Area - No internal header, header is managed by layout */}
            <DndContext
                sensors={sensors}
                collisionDetection={closestCorners}
                onDragStart={onDragStart}
                onDragOver={onDragOver}
                onDragEnd={onDragEnd}
            >
                <div className="flex-1 overflow-x-auto overflow-y-hidden p-4 sidebar-scroll">
                    <div className="flex h-full gap-0 pb-2">
                        <SortableContext items={stages.map(s => s._id)} strategy={horizontalListSortingStrategy}>
                            {stages.map((stage, index) => (
                                <div key={stage._id} className="flex h-full">
                                    {/* Insert indicator before this stage */}
                                    <div
                                        className="relative w-4 shrink-0 group/insert cursor-pointer"
                                        onMouseEnter={() => setHoverInsertIndex(index)}
                                        onMouseLeave={() => setHoverInsertIndex(null)}
                                        onClick={() => handleOpenAddStage(index)}
                                    >
                                        <div className={cn(
                                            "absolute left-1/2 -translate-x-1/2 top-0 bottom-0 w-1 rounded-full transition-all",
                                            hoverInsertIndex === index
                                                ? "bg-primary opacity-100"
                                                : "bg-transparent opacity-0 group-hover/insert:bg-primary/40 group-hover/insert:opacity-100"
                                        )} />
                                        <div className={cn(
                                            "absolute left-1/2 -translate-x-1/2 top-4 size-6 rounded-full bg-primary flex items-center justify-center transition-all",
                                            hoverInsertIndex === index
                                                ? "opacity-100 scale-100"
                                                : "opacity-0 scale-75 group-hover/insert:opacity-100 group-hover/insert:scale-100"
                                        )}>
                                            <IconPlus className="size-4 text-primary-foreground" />
                                        </div>
                                    </div>

                                    <ScrumStage
                                        stage={stage}
                                        cards={cardsByStage[stage._id] || []}
                                        members={members}
                                        onAddCard={handleOpenAddCard}
                                        onCardClick={(card) => setSelectedCardId(card._id)}
                                        onCardDelete={handleDeleteCard}
                                        onUpdateStage={handleUpdateStage}
                                        onDeleteStage={handleDeleteStage}
                                    />
                                </div>
                            ))}
                        </SortableContext>

                        {/* Insert indicator after last stage + Add Stage Button */}
                        <div
                            className="relative w-4 shrink-0 group/insert cursor-pointer"
                            onMouseEnter={() => setHoverInsertIndex(stages.length)}
                            onMouseLeave={() => setHoverInsertIndex(null)}
                            onClick={() => handleOpenAddStage(stages.length)}
                        >
                            <div className={cn(
                                "absolute left-1/2 -translate-x-1/2 top-0 bottom-0 w-1 rounded-full transition-all",
                                hoverInsertIndex === stages.length
                                    ? "bg-primary opacity-100"
                                    : "bg-transparent opacity-0 group-hover/insert:bg-primary/40 group-hover/insert:opacity-100"
                            )} />
                            <div className={cn(
                                "absolute left-1/2 -translate-x-1/2 top-4 size-6 rounded-full bg-primary flex items-center justify-center transition-all",
                                hoverInsertIndex === stages.length
                                    ? "opacity-100 scale-100"
                                    : "opacity-0 scale-75 group-hover/insert:opacity-100 group-hover/insert:scale-100"
                            )}>
                                <IconPlus className="size-4 text-primary-foreground" />
                            </div>
                        </div>

                        {/* Add Stage Button - Visible button at the end */}
                        <div className="shrink-0 flex flex-col h-full">
                            <Button
                                variant="ghost"
                                onClick={() => handleOpenAddStage()}
                                className={cn(
                                    "h-[52px] border border-dashed text-muted-foreground border-border/50 hover:border-primary/40 hover:text-primary transition-colors",
                                    stages.length < 4 ? "w-[280px] justify-start px-4" : "w-[52px] justify-center px-0"
                                )}
                            >
                                <IconPlus className={cn("size-4", stages.length < 4 && "mr-2")} />
                                {stages.length < 4 && <span>Añadir columna</span>}
                            </Button>
                        </div>
                    </div>
                </div>

                {/* Drag Overlay */}
                {createPortal(
                    <DragOverlay>
                        {activeId ? (
                            stages.find(s => s._id === activeId) ? (
                                <ScrumStage stage={stages.find(s => s._id === activeId)!} cards={cardsByStage[activeId] || []} members={members} />
                            ) : (
                                (() => {
                                    const card = cardsRaw?.find(c => c._id === activeId)
                                    return card ? <ScrumCard card={card} members={members} /> : null
                                })()
                            )
                        ) : null}
                    </DragOverlay>,
                    document.body
                )}
            </DndContext>

            <ScrumCardDetail
                cardId={selectedCardId}
                workspaceId={board?.workspaceId}
                isOpen={!!selectedCardId}
                onClose={() => setSelectedCardId(null)}
                existingTags={allTags}
            />

            {/* Add Card Dialog */}
            <Dialog open={addCardDialogOpen} onOpenChange={setAddCardDialogOpen}>
                <DialogContent className="sm:max-w-[400px]">
                    <DialogHeader>
                        <DialogTitle>Nueva Tarjeta</DialogTitle>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                        <div className="grid gap-2">
                            <Label htmlFor="card-title">Título de la tarea</Label>
                            <Input
                                id="card-title"
                                value={newCardTitle}
                                onChange={(e) => setNewCardTitle(e.target.value)}
                                placeholder="Ej: Implementar login, Revisar diseño..."
                                onKeyDown={(e) => {
                                    if (e.key === "Enter" && !isCreatingCard) {
                                        handleCreateCard()
                                    }
                                }}
                                autoFocus
                            />
                        </div>
                    </div>
                    <DialogFooter>
                        <Button
                            variant="outline"
                            onClick={() => setAddCardDialogOpen(false)}
                            disabled={isCreatingCard}
                        >
                            Cancelar
                        </Button>
                        <Button onClick={handleCreateCard} disabled={isCreatingCard}>
                            {isCreatingCard ? "Creando..." : "Crear"}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Add Stage Dialog */}
            <Dialog open={addStageDialogOpen} onOpenChange={setAddStageDialogOpen}>
                <DialogContent className="sm:max-w-[400px]">
                    <DialogHeader>
                        <DialogTitle>Nueva Columna</DialogTitle>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                        <div className="grid gap-2">
                            <Label htmlFor="stage-name">Nombre de la columna</Label>
                            <Input
                                id="stage-name"
                                value={newStageName}
                                onChange={(e) => setNewStageName(e.target.value)}
                                placeholder="Ej: Por hacer, En progreso, Completado..."
                                onKeyDown={(e) => {
                                    if (e.key === "Enter" && !isCreatingStage) {
                                        handleCreateStage()
                                    }
                                }}
                                autoFocus
                            />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="stage-color">Color</Label>
                            <div className="flex gap-2">
                                {[
                                    { color: "#64748b", name: "Gris" },
                                    { color: "#3b82f6", name: "Azul" },
                                    { color: "#22c55e", name: "Verde" },
                                    { color: "#eab308", name: "Amarillo" },
                                    { color: "#f97316", name: "Naranja" },
                                    { color: "#ef4444", name: "Rojo" },
                                    { color: "#a855f7", name: "Púrpura" },
                                    { color: "#ec4899", name: "Rosa" }
                                ].map(({ color, name }) => (
                                    <button
                                        key={color}
                                        type="button"
                                        onClick={() => setNewStageColor(color)}
                                        aria-label={`Seleccionar color ${name}`}
                                        className={cn(
                                            "size-8 rounded-full transition-all",
                                            newStageColor === color ? "ring-2 ring-offset-2 ring-primary" : "hover:scale-110"
                                        )}
                                        style={{ backgroundColor: color }}
                                    />
                                ))}
                            </div>
                        </div>
                    </div>
                    <DialogFooter>
                        <Button
                            variant="outline"
                            onClick={() => setAddStageDialogOpen(false)}
                            disabled={isCreatingStage}
                        >
                            Cancelar
                        </Button>
                        <Button onClick={handleCreateStage} disabled={isCreatingStage}>
                            {isCreatingStage ? "Creando..." : "Crear"}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    )
}

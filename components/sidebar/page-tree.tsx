"use client"

import { useQuery, useMutation } from "convex/react"
import { api } from "@/convex/_generated/api"
import { Id } from "@/convex/_generated/dataModel"
import { PageItem } from "./page-item"
import { useState, useMemo, useCallback } from "react"
import { LoadingSkeleton } from "@/components/shared"
import { toast } from "sonner"
import { useRouter, useParams } from "next/navigation"
import { Button } from "@/components/ui/button"
import { IconX, IconFolderPlus, IconTrash } from "@tabler/icons-react"
import {
    DndContext,
    DragOverlay,
    closestCenter,
    PointerSensor,
    useSensor,
    useSensors,
    DragStartEvent,
    DragEndEvent,
    DragOverEvent,
    MeasuringStrategy,
} from "@dnd-kit/core"
import {
    SortableContext,
    verticalListSortingStrategy,
} from "@dnd-kit/sortable"
import { cn } from "@/lib/utils"

interface PageTreeProps {
    workspaceId: Id<"workspaces">
    parentId?: Id<"pages">
    level?: number
}

interface PageWithChildren {
    _id: Id<"pages">
    title: string
    slug: string
    icon?: string
    parentId?: Id<"pages">
    hasChildren: boolean
    type?: "page" | "board"
    order?: number
    createdAt: number
}

export function PageTree({
    workspaceId,
    parentId,
    level = 0,
}: PageTreeProps) {
    const router = useRouter()
    const params = useParams()
    const workspaceSlug = params.workspaceSlug as string

    const pages = useQuery(api.pages.listByParent, {
        workspaceId,
        parentId,
    })

    const create = useMutation(api.pages.create)
    const archive = useMutation(api.pages.archive)
    const update = useMutation(api.pages.update)
    const duplicate = useMutation(api.pages.duplicate)
    const reorder = useMutation(api.pages.reorder)
    const moveUp = useMutation(api.pages.moveUp)
    const moveDown = useMutation(api.pages.moveDown)
    const nestUnderPrevious = useMutation(api.pages.nestUnderPrevious)
    const unnest = useMutation(api.pages.unnest)

    const [expanded, setExpanded] = useState<Record<string, boolean>>({})
    const [selectedPages, setSelectedPages] = useState<Id<"pages">[]>([])
    const [lastClickedPage, setLastClickedPage] = useState<Id<"pages"> | null>(null)
    const [activeId, setActiveId] = useState<Id<"pages"> | null>(null)
    const [overId, setOverId] = useState<Id<"pages"> | null>(null)
    const [dropPosition, setDropPosition] = useState<"before" | "after" | "inside" | null>(null)

    // Flatten all pages for shift-click range selection
    const allPages = useMemo(() => {
        if (!pages) return []
        return pages as PageWithChildren[]
    }, [pages])

    const pageIds = useMemo(() => allPages.map(p => p._id), [allPages])

    const sensors = useSensors(
        useSensor(PointerSensor, {
            activationConstraint: {
                distance: 8,
            },
        })
    )

    const toggleExpand = (id: string) => {
        setExpanded((prev) => ({
            ...prev,
            [id]: !prev[id],
        }))
    }

    const handlePageClick = (pageId: Id<"pages">, event: React.MouseEvent) => {
        if (event.shiftKey && lastClickedPage) {
            // Prevent default shift-click behavior (opening in new window)
            event.preventDefault()
            event.stopPropagation()

            // Shift-click: select range
            const lastIndex = allPages.findIndex(p => p._id === lastClickedPage)
            const currentIndex = allPages.findIndex(p => p._id === pageId)

            if (lastIndex !== -1 && currentIndex !== -1) {
                const start = Math.min(lastIndex, currentIndex)
                const end = Math.max(lastIndex, currentIndex)
                const rangeIds = allPages.slice(start, end + 1).map(p => p._id)
                setSelectedPages(rangeIds)
            }
        } else if (event.metaKey || event.ctrlKey) {
            // Prevent default ctrl/cmd-click behavior
            event.preventDefault()
            event.stopPropagation()

            // Cmd/Ctrl-click: toggle individual selection
            setSelectedPages(prev =>
                prev.includes(pageId)
                    ? prev.filter(id => id !== pageId)
                    : [...prev, pageId]
            )
            setLastClickedPage(pageId)
        } else {
            // Regular click: clear selection
            setSelectedPages([])
            setLastClickedPage(pageId)
        }
    }

    const handleNestSelected = async () => {
        if (selectedPages.length < 2) {
            toast.error("Selecciona al menos 2 páginas")
            return
        }

        try {
            // Use the first selected page as the parent
            const parentPageId = selectedPages[0]
            const childPages = selectedPages.slice(1)

            // Move all other selected pages under the first one
            await Promise.all(
                childPages.map(pageId =>
                    update({ pageId, parentId: parentPageId })
                )
            )

            // Expand the parent to show the nested pages
            setExpanded(prev => ({ ...prev, [parentPageId]: true }))
            setSelectedPages([])
            setLastClickedPage(null)

            toast.success(`${childPages.length} páginas anidadas`)
        } catch (error) {
            toast.error("Error al anidar páginas")
        }
    }

    const handleAddChild = async (pid: Id<"pages">) => {
        try {
            const { slug } = await create({
                workspaceId,
                title: "Sin título",
                parentId: pid,
            })
            setExpanded((prev) => ({ ...prev, [pid]: true }))
            toast.success("Sub-página creada")
        } catch (error) {
            toast.error("Error al crear sub-página")
        }
    }

    const handleArchive = async (id: Id<"pages">) => {
        try {
            await archive({ pageId: id })
            toast.success("Página archivada")
        } catch (error) {
            toast.error("Error al archivar página")
        }
    }

    const handleMove = async (id: Id<"pages">, targetId: Id<"pages"> | undefined) => {
        if (id === targetId) return

        try {
            // If the dragged page is in the selection, move all selected pages
            if (selectedPages.includes(id) && selectedPages.length > 1) {
                await Promise.all(
                    selectedPages.map(pageId =>
                        update({ pageId, parentId: targetId })
                    )
                )
                if (targetId) {
                    setExpanded((prev) => ({ ...prev, [targetId]: true }))
                }
                toast.success(`${selectedPages.length} páginas movidas`)
                setSelectedPages([])
                setLastClickedPage(null)
            } else {
                // Move single page
                await update({
                    pageId: id,
                    parentId: targetId,
                })
                if (targetId) {
                    setExpanded((prev) => ({ ...prev, [targetId]: true }))
                }
                toast.success("Página movida")
            }
        } catch (error) {
            toast.error("Error al mover página")
        }
    }

    const handleDuplicate = async (id: Id<"pages">) => {
        try {
            const { slug } = await duplicate({ pageId: id })
            toast.success("Página duplicada")
            // Navigate to the new page
            if (workspaceSlug) {
                router.push(`/${workspaceSlug}/${slug}`)
            }
        } catch (error) {
            toast.error("Error al duplicar página")
        }
    }

    const handleMoveUp = async (id: Id<"pages">) => {
        try {
            const result = await moveUp({ pageId: id })
            if (!result.success) {
                toast.error(result.message || "No se puede mover más arriba")
            }
        } catch (error) {
            toast.error("Error al mover página")
        }
    }

    const handleMoveDown = async (id: Id<"pages">) => {
        try {
            const result = await moveDown({ pageId: id })
            if (!result.success) {
                toast.error(result.message || "No se puede mover más abajo")
            }
        } catch (error) {
            toast.error("Error al mover página")
        }
    }

    const handleNest = async (id: Id<"pages">) => {
        try {
            const result = await nestUnderPrevious({ pageId: id })
            if (!result.success) {
                toast.error(result.message || "No hay página anterior para anidar")
            } else {
                if (result.newParentId) {
                    setExpanded(prev => ({ ...prev, [result.newParentId!]: true }))
                }
                toast.success("Página anidada")
            }
        } catch (error) {
            toast.error("Error al anidar página")
        }
    }

    const handleUnnest = async (id: Id<"pages">) => {
        try {
            const result = await unnest({ pageId: id })
            if (!result.success) {
                toast.error(result.message || "La página ya está en el nivel raíz")
            } else {
                toast.success("Página desanidada")
            }
        } catch (error) {
            toast.error("Error al desanidar página")
        }
    }

    // DnD handlers
    const handleDragStart = (event: DragStartEvent) => {
        setActiveId(event.active.id as Id<"pages">)
    }

    const handleDragOver = (event: DragOverEvent) => {
        const { over, active } = event

        if (!over) {
            setOverId(null)
            setDropPosition(null)
            return
        }

        const overId = over.id as Id<"pages">
        const activeId = active.id as Id<"pages">

        if (overId === activeId) {
            setOverId(null)
            setDropPosition(null)
            return
        }

        setOverId(overId)

        // Determine drop position based on cursor position
        const overRect = over.rect
        if (overRect) {
            const offsetY = (event.activatorEvent as MouseEvent)?.clientY || 0
            const relativeY = offsetY - overRect.top
            const height = overRect.height

            if (relativeY < height * 0.25) {
                setDropPosition("before")
            } else if (relativeY > height * 0.75) {
                setDropPosition("after")
            } else {
                setDropPosition("inside")
            }
        }
    }

    const handleDragEnd = async (event: DragEndEvent) => {
        const { active, over } = event

        // Capture position before clearing state
        const currentDropPosition = dropPosition

        setActiveId(null)
        setOverId(null)
        setDropPosition(null)

        if (!over || active.id === over.id) return

        const activePageId = active.id as Id<"pages">
        const overPageId = over.id as Id<"pages">

        const activeIndex = allPages.findIndex(p => p._id === activePageId)
        const overIndex = allPages.findIndex(p => p._id === overPageId)

        if (activeIndex === -1 || overIndex === -1) return

        try {
            if (currentDropPosition === "inside") {
                // Nest inside the target page
                await update({ pageId: activePageId, parentId: overPageId })
                setExpanded(prev => ({ ...prev, [overPageId]: true }))
                toast.success("Página anidada")
            } else if (currentDropPosition === "before" || currentDropPosition === "after") {
                // Reorder: move before or after
                // When calculating target index, we need to account for the removal of the active item
                let targetIndex = overIndex

                if (currentDropPosition === "after") {
                    targetIndex = overIndex + 1
                }

                // If moving down (active is before over), removing active shifts everything up by 1
                // So we need to subtract 1 from the target index
                if (activeIndex < overIndex) {
                    targetIndex = targetIndex - 1
                }

                await reorder({
                    pageId: activePageId,
                    targetParentId: parentId,
                    targetIndex: Math.max(0, targetIndex),
                })
                toast.success("Página reordenada")
            }
        } catch (error) {
            toast.error("Error al mover página")
        }
    }

    const handleDragCancel = () => {
        setActiveId(null)
        setOverId(null)
        setDropPosition(null)
    }

    const activePage = activeId ? allPages.find(p => p._id === activeId) : null

    if (pages === undefined) {
        return (
            <div className="space-y-2 py-2" style={{ paddingLeft: `${level * 12 + 12}px` }}>
                <LoadingSkeleton variant="sidebar" />
                <LoadingSkeleton variant="sidebar" />
            </div>
        )
    }

    // Only render DndContext at root level
    if (level === 0) {
        return (
            <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragStart={handleDragStart}
                onDragOver={handleDragOver}
                onDragEnd={handleDragEnd}
                onDragCancel={handleDragCancel}
                measuring={{
                    droppable: {
                        strategy: MeasuringStrategy.Always,
                    },
                }}
            >
                <PageTreeContent
                    workspaceId={workspaceId}
                    parentId={parentId}
                    level={level}
                    pages={allPages}
                    pageIds={pageIds}
                    expanded={expanded}
                    selectedPages={selectedPages}
                    overId={overId}
                    dropPosition={dropPosition}
                    toggleExpand={toggleExpand}
                    handlePageClick={handlePageClick}
                    handleNestSelected={handleNestSelected}
                    handleAddChild={handleAddChild}
                    handleArchive={handleArchive}
                    handleMove={handleMove}
                    handleDuplicate={handleDuplicate}
                    handleMoveUp={handleMoveUp}
                    handleMoveDown={handleMoveDown}
                    handleNest={handleNest}
                    handleUnnest={handleUnnest}
                    setSelectedPages={setSelectedPages}
                    setLastClickedPage={setLastClickedPage}
                    archive={archive}
                />
                <DragOverlay dropAnimation={{
                    duration: 200,
                    easing: "cubic-bezier(0.18, 0.67, 0.6, 1.22)",
                }}>
                    {activePage && (
                        <div className="flex items-center gap-2 px-3 py-1.5 bg-accent rounded-md shadow-lg border border-primary/20">
                            <span className="text-base">{activePage.icon || "📄"}</span>
                            <span className="text-sm font-medium truncate">{activePage.title}</span>
                        </div>
                    )}
                </DragOverlay>
            </DndContext>
        )
    }

    return (
        <PageTreeContent
            workspaceId={workspaceId}
            parentId={parentId}
            level={level}
            pages={allPages}
            pageIds={pageIds}
            expanded={expanded}
            selectedPages={selectedPages}
            overId={overId}
            dropPosition={dropPosition}
            toggleExpand={toggleExpand}
            handlePageClick={handlePageClick}
            handleNestSelected={handleNestSelected}
            handleAddChild={handleAddChild}
            handleArchive={handleArchive}
            handleMove={handleMove}
            handleDuplicate={handleDuplicate}
            handleMoveUp={handleMoveUp}
            handleMoveDown={handleMoveDown}
            handleNest={handleNest}
            handleUnnest={handleUnnest}
            setSelectedPages={setSelectedPages}
            setLastClickedPage={setLastClickedPage}
            archive={archive}
        />
    )
}

interface PageTreeContentProps {
    workspaceId: Id<"workspaces">
    parentId?: Id<"pages">
    level: number
    pages: PageWithChildren[]
    pageIds: Id<"pages">[]
    expanded: Record<string, boolean>
    selectedPages: Id<"pages">[]
    overId: Id<"pages"> | null
    dropPosition: "before" | "after" | "inside" | null
    toggleExpand: (id: string) => void
    handlePageClick: (pageId: Id<"pages">, event: React.MouseEvent) => void
    handleNestSelected: () => Promise<void>
    handleAddChild: (pid: Id<"pages">) => Promise<void>
    handleArchive: (id: Id<"pages">) => Promise<void>
    handleMove: (id: Id<"pages">, targetId: Id<"pages"> | undefined) => Promise<void>
    handleDuplicate: (id: Id<"pages">) => Promise<void>
    handleMoveUp: (id: Id<"pages">) => Promise<void>
    handleMoveDown: (id: Id<"pages">) => Promise<void>
    handleNest: (id: Id<"pages">) => Promise<void>
    handleUnnest: (id: Id<"pages">) => Promise<void>
    setSelectedPages: React.Dispatch<React.SetStateAction<Id<"pages">[]>>
    setLastClickedPage: React.Dispatch<React.SetStateAction<Id<"pages"> | null>>
    archive: any
}

function PageTreeContent({
    workspaceId,
    parentId,
    level,
    pages,
    pageIds,
    expanded,
    selectedPages,
    overId,
    dropPosition,
    toggleExpand,
    handlePageClick,
    handleNestSelected,
    handleAddChild,
    handleArchive,
    handleMove,
    handleDuplicate,
    handleMoveUp,
    handleMoveDown,
    handleNest,
    handleUnnest,
    setSelectedPages,
    setLastClickedPage,
    archive,
}: PageTreeContentProps) {
    return (
        <div className="group/tree flex flex-col gap-0.5 w-[240px] max-w-full overflow-hidden shrink-0">
            {/* Selection action bar - sticky */}
            {level === 0 && selectedPages.length > 0 && (
                <div className="sticky top-0 z-10 mx-1 mb-2 p-1.5 bg-primary/10 border border-primary/20 rounded-lg flex items-center justify-between backdrop-blur-sm">
                    <span className="text-xs font-medium pl-1">
                        {selectedPages.length}
                    </span>
                    <div className="flex gap-0.5">
                        {selectedPages.length >= 2 && (
                            <Button
                                size="icon"
                                variant="ghost"
                                onClick={handleNestSelected}
                                className="h-6 w-6"
                                title="Anidar páginas"
                            >
                                <IconFolderPlus className="size-3.5" />
                            </Button>
                        )}
                        <Button
                            size="icon"
                            variant="ghost"
                            onClick={async () => {
                                try {
                                    await Promise.all(
                                        selectedPages.map(id => archive({ pageId: id }))
                                    )
                                    toast.success(`${selectedPages.length} páginas archivadas`)
                                    setSelectedPages([])
                                    setLastClickedPage(null)
                                } catch (error) {
                                    toast.error("Error al archivar")
                                }
                            }}
                            className="h-6 w-6 text-destructive hover:text-destructive hover:bg-destructive/10"
                            title="Archivar seleccionadas"
                        >
                            <IconTrash className="size-3.5" />
                        </Button>
                        <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => {
                                setSelectedPages([])
                                setLastClickedPage(null)
                            }}
                            className="h-6 w-6"
                            title="Cancelar selección"
                        >
                            <IconX className="size-3.5" />
                        </Button>
                    </div>
                </div>
            )}

            <SortableContext items={pageIds} strategy={verticalListSortingStrategy}>
                {pages.map((page, index) => (
                    <div
                        key={page._id}
                        onClick={(e) => handlePageClick(page._id, e)}
                        className={cn(
                            "transition-all duration-200 rounded-md",
                            selectedPages.includes(page._id) && "bg-primary/5 ring-1 ring-primary/20"
                        )}
                    >
                        {/* Drop indicator before */}
                        {overId === page._id && dropPosition === "before" && (
                            <div className="h-0.5 bg-primary rounded-full mx-2 mb-0.5 animate-pulse" />
                        )}

                        <PageItem
                            page={page as any}
                            level={level}
                            expanded={expanded[page._id]}
                            onExpand={() => toggleExpand(page._id)}
                            onAddChild={handleAddChild}
                            onArchive={handleArchive}
                            onMove={handleMove}
                            onDuplicate={handleDuplicate}
                            onMoveUp={handleMoveUp}
                            onMoveDown={handleMoveDown}
                            onNest={handleNest}
                            onUnnest={handleUnnest}
                            hasChildren={(page as any).hasChildren}
                            isOver={overId === page._id && dropPosition === "inside"}
                            isFirst={index === 0}
                            isLast={index === pages.length - 1}
                            hasParent={!!parentId}
                        >
                            <PageTree
                                workspaceId={workspaceId}
                                parentId={page._id}
                                level={level + 1}
                            />
                        </PageItem>

                        {/* Drop indicator after */}
                        {overId === page._id && dropPosition === "after" && (
                            <div className="h-0.5 bg-primary rounded-full mx-2 mt-0.5 animate-pulse" />
                        )}
                    </div>
                ))}
            </SortableContext>
        </div>
    )
}

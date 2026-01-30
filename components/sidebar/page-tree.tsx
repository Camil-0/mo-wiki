"use client"

import { useQuery, useMutation } from "convex/react"
import { api } from "@/convex/_generated/api"
import { Id } from "@/convex/_generated/dataModel"
import { PageItem } from "./page-item"
import { useState, useMemo, useCallback, useRef } from "react"
import { LoadingSkeleton } from "@/components/shared"
import { toast } from "sonner"
import { useRouter, useParams } from "next/navigation"
import { Button } from "@/components/ui/button"
import { IconX, IconFolderPlus, IconTrash } from "@tabler/icons-react"
import {
    DndContext,
    DragOverlay,
    PointerSensor,
    useSensor,
    useSensors,
    DragStartEvent,
    DragEndEvent,
    DragOverEvent,
    MeasuringStrategy,
    pointerWithin,
    rectIntersection,
    CollisionDetection,
    DroppableContainer,
    UniqueIdentifier,
} from "@dnd-kit/core"
import {
    SortableContext,
    verticalListSortingStrategy,
} from "@dnd-kit/sortable"
import { cn } from "@/lib/utils"

// ─── Types ───────────────────────────────────────────────────────────

interface PageNode {
    _id: Id<"pages">
    title: string
    slug: string
    icon?: string
    parentId?: Id<"pages">
    type?: "page" | "board"
    order?: number
    createdAt: number
    children: PageNode[]
}

interface FlatItem {
    _id: Id<"pages">
    title: string
    slug: string
    icon?: string
    parentId?: Id<"pages">
    type?: "page" | "board"
    order?: number
    createdAt: number
    depth: number
    hasChildren: boolean
    index: number // index among its siblings
    siblingCount: number // total siblings at this level
}

interface PageTreeProps {
    workspaceId: Id<"workspaces">
}

// ─── Tree Helpers ────────────────────────────────────────────────────

function buildTree(
    pages: Array<{
        _id: Id<"pages">
        title: string
        slug: string
        icon?: string
        parentId?: Id<"pages">
        type?: "page" | "board"
        order?: number
        createdAt: number
    }>
): PageNode[] {
    const map = new Map<string, PageNode>()
    const roots: PageNode[] = []

    // Create nodes
    for (const page of pages) {
        map.set(page._id, { ...page, children: [] })
    }

    // Build parent-child relationships
    for (const page of pages) {
        const node = map.get(page._id)!
        if (page.parentId && map.has(page.parentId)) {
            map.get(page.parentId)!.children.push(node)
        } else {
            roots.push(node)
        }
    }

    // Sort children at each level
    const sortNodes = (nodes: PageNode[]) => {
        nodes.sort((a, b) => (a.order ?? a.createdAt) - (b.order ?? b.createdAt))
        for (const node of nodes) {
            sortNodes(node.children)
        }
    }
    sortNodes(roots)

    return roots
}

function flattenTree(
    nodes: PageNode[],
    expanded: Record<string, boolean>,
    depth: number = 0,
    activeId: Id<"pages"> | null = null
): FlatItem[] {
    const result: FlatItem[] = []

    for (let i = 0; i < nodes.length; i++) {
        const node = nodes[i]
        result.push({
            _id: node._id,
            title: node.title,
            slug: node.slug,
            icon: node.icon,
            parentId: node.parentId,
            type: node.type,
            order: node.order,
            createdAt: node.createdAt,
            depth,
            hasChildren: node.children.length > 0,
            index: i,
            siblingCount: nodes.length,
        })

        // Show children if expanded (but collapse the dragged item's children)
        if (expanded[node._id] && node._id !== activeId) {
            result.push(...flattenTree(node.children, expanded, depth + 1, activeId))
        }
    }

    return result
}

function findAllDescendantIds(nodes: PageNode[], targetId: Id<"pages">): Set<string> {
    const ids = new Set<string>()

    function findNode(nodes: PageNode[]): PageNode | null {
        for (const node of nodes) {
            if (node._id === targetId) return node
            const found = findNode(node.children)
            if (found) return found
        }
        return null
    }

    function collectIds(node: PageNode) {
        ids.add(node._id)
        for (const child of node.children) {
            collectIds(child)
        }
    }

    const target = findNode(nodes)
    if (target) {
        collectIds(target)
    }

    return ids
}

// ─── Custom Collision Detection ──────────────────────────────────────
// Use pointerWithin first, fallback to rectIntersection

function customCollisionDetection(args: Parameters<CollisionDetection>[0]) {
    const pointerCollisions = pointerWithin(args)
    if (pointerCollisions.length > 0) {
        return pointerCollisions
    }
    return rectIntersection(args)
}

// ─── Main Component ──────────────────────────────────────────────────

export function PageTree({ workspaceId }: PageTreeProps) {
    const router = useRouter()
    const params = useParams()
    const workspaceSlug = params.workspaceSlug as string

    // Fetch ALL pages at once to build the tree client-side
    const allPagesRaw = useQuery(api.pages.list, { workspaceId })

    const create = useMutation(api.pages.create)
    const archive = useMutation(api.pages.archive)
    const update = useMutation(api.pages.update)
    const duplicate = useMutation(api.pages.duplicate)
    const reorder = useMutation(api.pages.reorder)
    const moveUpMut = useMutation(api.pages.moveUp)
    const moveDownMut = useMutation(api.pages.moveDown)
    const nestUnderPreviousMut = useMutation(api.pages.nestUnderPrevious)
    const unnestMut = useMutation(api.pages.unnest)

    const [expanded, setExpanded] = useState<Record<string, boolean>>({})
    const [selectedPages, setSelectedPages] = useState<Id<"pages">[]>([])
    const [lastClickedPage, setLastClickedPage] = useState<Id<"pages"> | null>(null)
    const [activeId, setActiveId] = useState<Id<"pages"> | null>(null)
    const [overId, setOverId] = useState<Id<"pages"> | null>(null)
    const [dropPosition, setDropPosition] = useState<"before" | "after" | "inside" | null>(null)

    // Track the real pointer Y for accurate drop zone calculation
    const pointerYRef = useRef<number>(0)

    const sensors = useSensors(
        useSensor(PointerSensor, {
            activationConstraint: { distance: 8 },
        })
    )

    // ─── Derived Data ─────────────────────────────────────────────────

    const tree = useMemo(() => {
        if (!allPagesRaw) return []
        return buildTree(allPagesRaw as any[])
    }, [allPagesRaw])

    const flatItems = useMemo(() => {
        return flattenTree(tree, expanded, 0, activeId)
    }, [tree, expanded, activeId])

    const flatIds = useMemo(() => flatItems.map(item => item._id), [flatItems])

    // Map for quick lookup
    const itemMap = useMemo(() => {
        const map = new Map<string, FlatItem>()
        for (const item of flatItems) {
            map.set(item._id, item)
        }
        return map
    }, [flatItems])

    // ─── Handlers: Navigation & Selection ─────────────────────────────

    const toggleExpand = useCallback((id: string) => {
        setExpanded((prev) => ({ ...prev, [id]: !prev[id] }))
    }, [])

    const handlePageClick = useCallback((pageId: Id<"pages">, event: React.MouseEvent) => {
        if (event.shiftKey && lastClickedPage) {
            event.preventDefault()
            event.stopPropagation()

            const lastIndex = flatItems.findIndex(p => p._id === lastClickedPage)
            const currentIndex = flatItems.findIndex(p => p._id === pageId)

            if (lastIndex !== -1 && currentIndex !== -1) {
                const start = Math.min(lastIndex, currentIndex)
                const end = Math.max(lastIndex, currentIndex)
                const rangeIds = flatItems.slice(start, end + 1).map(p => p._id)
                setSelectedPages(rangeIds)
            }
        } else if (event.metaKey || event.ctrlKey) {
            event.preventDefault()
            event.stopPropagation()

            setSelectedPages(prev =>
                prev.includes(pageId)
                    ? prev.filter(id => id !== pageId)
                    : [...prev, pageId]
            )
            setLastClickedPage(pageId)
        } else {
            setSelectedPages([])
            setLastClickedPage(pageId)
        }
    }, [lastClickedPage, flatItems])

    // ─── Handlers: Page Operations ────────────────────────────────────

    const handleNestSelected = useCallback(async () => {
        if (selectedPages.length < 2) {
            toast.error("Selecciona al menos 2 páginas")
            return
        }
        try {
            const parentPageId = selectedPages[0]
            const childPages = selectedPages.slice(1)
            await Promise.all(
                childPages.map(pageId => update({ pageId, parentId: parentPageId }))
            )
            setExpanded(prev => ({ ...prev, [parentPageId]: true }))
            setSelectedPages([])
            setLastClickedPage(null)
            toast.success(`${childPages.length} páginas anidadas`)
        } catch {
            toast.error("Error al anidar páginas")
        }
    }, [selectedPages, update])

    const handleAddChild = useCallback(async (pid: Id<"pages">) => {
        try {
            await create({ workspaceId, title: "Sin título", parentId: pid })
            setExpanded((prev) => ({ ...prev, [pid]: true }))
            toast.success("Sub-página creada")
        } catch {
            toast.error("Error al crear sub-página")
        }
    }, [workspaceId, create])

    const handleArchive = useCallback(async (id: Id<"pages">) => {
        try {
            await archive({ pageId: id })
            toast.success("Página archivada")
        } catch {
            toast.error("Error al archivar página")
        }
    }, [archive])

    const handleMove = useCallback(async (id: Id<"pages">, targetId: Id<"pages"> | undefined) => {
        if (id === targetId) return
        try {
            if (selectedPages.includes(id) && selectedPages.length > 1) {
                await Promise.all(
                    selectedPages.map(pageId => update({ pageId, parentId: targetId }))
                )
                if (targetId) setExpanded((prev) => ({ ...prev, [targetId]: true }))
                toast.success(`${selectedPages.length} páginas movidas`)
                setSelectedPages([])
                setLastClickedPage(null)
            } else {
                await update({ pageId: id, parentId: targetId })
                if (targetId) setExpanded((prev) => ({ ...prev, [targetId]: true }))
                toast.success("Página movida")
            }
        } catch {
            toast.error("Error al mover página")
        }
    }, [selectedPages, update])

    const handleDuplicate = useCallback(async (id: Id<"pages">) => {
        try {
            const { slug } = await duplicate({ pageId: id })
            toast.success("Página duplicada")
            if (workspaceSlug) router.push(`/${workspaceSlug}/${slug}`)
        } catch {
            toast.error("Error al duplicar página")
        }
    }, [workspaceSlug, duplicate, router])

    const handleMoveUp = useCallback(async (id: Id<"pages">) => {
        try {
            const result = await moveUpMut({ pageId: id })
            if (!result.success) toast.error(result.message || "No se puede mover más arriba")
        } catch {
            toast.error("Error al mover página")
        }
    }, [moveUpMut])

    const handleMoveDown = useCallback(async (id: Id<"pages">) => {
        try {
            const result = await moveDownMut({ pageId: id })
            if (!result.success) toast.error(result.message || "No se puede mover más abajo")
        } catch {
            toast.error("Error al mover página")
        }
    }, [moveDownMut])

    const handleNest = useCallback(async (id: Id<"pages">) => {
        try {
            const result = await nestUnderPreviousMut({ pageId: id })
            if (!result.success) {
                toast.error(result.message || "No hay página anterior para anidar")
            } else {
                if (result.newParentId) {
                    setExpanded(prev => ({ ...prev, [result.newParentId!]: true }))
                }
                toast.success("Página anidada")
            }
        } catch {
            toast.error("Error al anidar página")
        }
    }, [nestUnderPreviousMut])

    const handleUnnest = useCallback(async (id: Id<"pages">) => {
        try {
            const result = await unnestMut({ pageId: id })
            if (!result.success) {
                toast.error(result.message || "La página ya está en el nivel raíz")
            } else {
                toast.success("Página desanidada")
            }
        } catch {
            toast.error("Error al desanidar página")
        }
    }, [unnestMut])

    // ─── DnD Handlers ─────────────────────────────────────────────────

    const handleDragStart = useCallback((event: DragStartEvent) => {
        setActiveId(event.active.id as Id<"pages">)
    }, [])

    const handleDragOver = useCallback((event: DragOverEvent) => {
        const { over, active } = event

        if (!over) {
            setOverId(null)
            setDropPosition(null)
            return
        }

        const overItemId = over.id as Id<"pages">
        const activeItemId = active.id as Id<"pages">

        if (overItemId === activeItemId) {
            setOverId(null)
            setDropPosition(null)
            return
        }

        // Don't allow dropping onto own descendants
        const descendantIds = findAllDescendantIds(tree, activeItemId)
        if (descendantIds.has(overItemId)) {
            setOverId(null)
            setDropPosition(null)
            return
        }

        setOverId(overItemId)

        // Calculate drop position using the CURRENT pointer position
        // We get pointer coords from the delta + initial active rect
        const overRect = over.rect
        if (overRect) {
            // Use the stored pointer Y from the global listener
            const pointerY = pointerYRef.current
            const relativeY = pointerY - overRect.top
            const height = overRect.height

            if (height > 0) {
                if (relativeY < height * 0.25) {
                    setDropPosition("before")
                } else if (relativeY > height * 0.75) {
                    setDropPosition("after")
                } else {
                    setDropPosition("inside")
                }
            }
        }
    }, [tree])

    const handleDragEnd = useCallback(async (event: DragEndEvent) => {
        const { active, over } = event
        const currentDropPosition = dropPosition
        const currentOverId = overId

        setActiveId(null)
        setOverId(null)
        setDropPosition(null)

        if (!over || !currentOverId || active.id === over.id || !currentDropPosition) return

        const activePageId = active.id as Id<"pages">
        const overPageId = currentOverId

        // Get over item info from the flat list
        const overItem = itemMap.get(overPageId)
        if (!overItem) return

        // Don't allow dropping onto own descendants
        const descendantIds = findAllDescendantIds(tree, activePageId)
        if (descendantIds.has(overPageId)) return

        try {
            if (currentDropPosition === "inside") {
                // Nest inside the target page
                await reorder({
                    pageId: activePageId,
                    targetParentId: overPageId,
                    targetIndex: 0,
                })
                setExpanded(prev => ({ ...prev, [overPageId]: true }))
            } else {
                // Reorder: move before or after a sibling
                // The target parent is the SAME parent as the over item
                const targetParentId = overItem.parentId

                // Calculate the target index among the siblings of the over item
                // We need the over item's index among its OWN siblings
                let targetIndex = overItem.index

                if (currentDropPosition === "after") {
                    targetIndex = overItem.index + 1
                }

                // If the active page is currently a sibling of the over page at the same level,
                // and it's above the over page, we need to adjust for removal
                const activeItem = itemMap.get(activePageId)
                if (
                    activeItem &&
                    activeItem.parentId === targetParentId &&
                    activeItem.index < overItem.index
                ) {
                    targetIndex = Math.max(0, targetIndex - 1)
                }

                await reorder({
                    pageId: activePageId,
                    targetParentId,
                    targetIndex: Math.max(0, targetIndex),
                })
            }
        } catch {
            toast.error("Error al mover página")
        }
    }, [dropPosition, overId, itemMap, tree, reorder])

    const handleDragCancel = useCallback(() => {
        setActiveId(null)
        setOverId(null)
        setDropPosition(null)
    }, [])

    // Track pointer position globally during drag for accurate drop zone calculation
    const handlePointerMove = useCallback((e: React.PointerEvent) => {
        if (activeId) {
            pointerYRef.current = e.clientY
        }
    }, [activeId])

    // ─── Find active page for overlay ─────────────────────────────────

    const activePage = activeId ? flatItems.find(p => p._id === activeId) : null

    // ─── Render ───────────────────────────────────────────────────────

    if (allPagesRaw === undefined) {
        return (
            <div className="space-y-2 py-2 pl-3">
                <LoadingSkeleton variant="sidebar" />
                <LoadingSkeleton variant="sidebar" />
            </div>
        )
    }

    return (
        <div onPointerMove={handlePointerMove}>
            <DndContext
                sensors={sensors}
                collisionDetection={customCollisionDetection}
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
                <div className="group/tree flex flex-col gap-0.5 w-[240px] max-w-full overflow-hidden shrink-0">
                    {/* Selection action bar */}
                    {selectedPages.length > 0 && (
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
                                        } catch {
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

                    <SortableContext items={flatIds} strategy={verticalListSortingStrategy}>
                        <TreeRenderer
                            nodes={tree}
                            depth={0}
                            expanded={expanded}
                            selectedPages={selectedPages}
                            activeId={activeId}
                            overId={overId}
                            dropPosition={dropPosition}
                            toggleExpand={toggleExpand}
                            handlePageClick={handlePageClick}
                            handleAddChild={handleAddChild}
                            handleArchive={handleArchive}
                            handleMove={handleMove}
                            handleDuplicate={handleDuplicate}
                            handleMoveUp={handleMoveUp}
                            handleMoveDown={handleMoveDown}
                            handleNest={handleNest}
                            handleUnnest={handleUnnest}
                            flatItems={flatItems}
                        />
                    </SortableContext>
                </div>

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
        </div>
    )
}

// ─── Recursive Tree Renderer ─────────────────────────────────────────

interface TreeRendererProps {
    nodes: PageNode[]
    depth: number
    expanded: Record<string, boolean>
    selectedPages: Id<"pages">[]
    activeId: Id<"pages"> | null
    overId: Id<"pages"> | null
    dropPosition: "before" | "after" | "inside" | null
    toggleExpand: (id: string) => void
    handlePageClick: (pageId: Id<"pages">, event: React.MouseEvent) => void
    handleAddChild: (pid: Id<"pages">) => Promise<void>
    handleArchive: (id: Id<"pages">) => Promise<void>
    handleMove: (id: Id<"pages">, targetId: Id<"pages"> | undefined) => Promise<void>
    handleDuplicate: (id: Id<"pages">) => Promise<void>
    handleMoveUp: (id: Id<"pages">) => Promise<void>
    handleMoveDown: (id: Id<"pages">) => Promise<void>
    handleNest: (id: Id<"pages">) => Promise<void>
    handleUnnest: (id: Id<"pages">) => Promise<void>
    flatItems: FlatItem[]
}

function TreeRenderer({
    nodes,
    depth,
    expanded,
    selectedPages,
    activeId,
    overId,
    dropPosition,
    toggleExpand,
    handlePageClick,
    handleAddChild,
    handleArchive,
    handleMove,
    handleDuplicate,
    handleMoveUp,
    handleMoveDown,
    handleNest,
    handleUnnest,
    flatItems,
}: TreeRendererProps) {
    return (
        <>
            {nodes.map((node, index) => {
                // Don't render the currently dragged item in place
                const isDragging = node._id === activeId

                return (
                    <div
                        key={node._id}
                        onClick={(e) => handlePageClick(node._id, e)}
                        className={cn(
                            "transition-all duration-200 rounded-md",
                            selectedPages.includes(node._id) && "bg-primary/5 ring-1 ring-primary/20",
                            isDragging && "opacity-40"
                        )}
                    >
                        {/* Drop indicator before */}
                        {overId === node._id && dropPosition === "before" && (
                            <div
                                className="h-0.5 bg-primary rounded-full mb-0.5 animate-pulse"
                                style={{ marginLeft: `${depth * 12 + 8}px`, marginRight: '8px' }}
                            />
                        )}

                        <PageItem
                            page={node as any}
                            level={depth}
                            expanded={expanded[node._id]}
                            onExpand={() => toggleExpand(node._id)}
                            onAddChild={handleAddChild}
                            onArchive={handleArchive}
                            onMove={handleMove}
                            onDuplicate={handleDuplicate}
                            onMoveUp={handleMoveUp}
                            onMoveDown={handleMoveDown}
                            onNest={handleNest}
                            onUnnest={handleUnnest}
                            hasChildren={node.children.length > 0}
                            isOver={overId === node._id && dropPosition === "inside"}
                            isFirst={index === 0}
                            isLast={index === nodes.length - 1}
                            hasParent={depth > 0}
                        >
                            {/* Render children if expanded and not the actively dragged item */}
                            {expanded[node._id] && node._id !== activeId && node.children.length > 0 && (
                                <TreeRenderer
                                    nodes={node.children}
                                    depth={depth + 1}
                                    expanded={expanded}
                                    selectedPages={selectedPages}
                                    activeId={activeId}
                                    overId={overId}
                                    dropPosition={dropPosition}
                                    toggleExpand={toggleExpand}
                                    handlePageClick={handlePageClick}
                                    handleAddChild={handleAddChild}
                                    handleArchive={handleArchive}
                                    handleMove={handleMove}
                                    handleDuplicate={handleDuplicate}
                                    handleMoveUp={handleMoveUp}
                                    handleMoveDown={handleMoveDown}
                                    handleNest={handleNest}
                                    handleUnnest={handleUnnest}
                                    flatItems={flatItems}
                                />
                            )}
                        </PageItem>

                        {/* Drop indicator after */}
                        {overId === node._id && dropPosition === "after" && (
                            <div
                                className="h-0.5 bg-primary rounded-full mt-0.5 animate-pulse"
                                style={{ marginLeft: `${depth * 12 + 8}px`, marginRight: '8px' }}
                            />
                        )}
                    </div>
                )
            })}
        </>
    )
}

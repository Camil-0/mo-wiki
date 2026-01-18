"use client"

import { useQuery, useMutation } from "convex/react"
import { api } from "@/convex/_generated/api"
import { Id } from "@/convex/_generated/dataModel"
import { PageItem } from "./page-item"
import { useState, useMemo } from "react"
import { LoadingSkeleton } from "@/components/shared"
import { toast } from "sonner"
import { useRouter, useParams } from "next/navigation"
import { Button } from "@/components/ui/button"
import { IconX, IconFolderPlus, IconTrash } from "@tabler/icons-react"

interface PageTreeProps {
    workspaceId: Id<"workspaces">
    parentId?: Id<"pages">
    level?: number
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

    const [expanded, setExpanded] = useState<Record<string, boolean>>({})
    const [selectedPages, setSelectedPages] = useState<Id<"pages">[]>([])
    const [lastClickedPage, setLastClickedPage] = useState<Id<"pages"> | null>(null)

    // Flatten all pages for shift-click range selection
    const allPages = useMemo(() => {
        if (!pages) return []
        return pages
    }, [pages])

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

    const [isDraggingRoot, setIsDraggingRoot] = useState(false)

    const handleDropRoot = (e: React.DragEvent) => {
        e.preventDefault()
        setIsDraggingRoot(false)
        const draggedId = e.dataTransfer.getData("pageId") as Id<"pages">
        if (draggedId) {
            handleMove(draggedId, undefined)
        }
    }

    if (pages === undefined) {
        return (
            <div className="space-y-2 py-2" style={{ paddingLeft: `${level * 12 + 12}px` }}>
                <LoadingSkeleton variant="sidebar" />
                <LoadingSkeleton variant="sidebar" />
            </div>
        )
    }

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

            {/* Drop zone for moving to root */}
            {level === 0 && (
                <div
                    onDragOver={(e) => { e.preventDefault(); setIsDraggingRoot(true) }}
                    onDragLeave={() => setIsDraggingRoot(false)}
                    onDrop={handleDropRoot}
                    className={cn(
                        "h-1 transition-all rounded-full mx-2 my-1 shrink-0",
                        isDraggingRoot ? "h-6 bg-primary/10 border border-dashed border-primary" : "h-0.5 opacity-0 group-hover/tree:opacity-10 bg-muted-foreground/20"
                    )}
                />
            )}

            {pages.map((page) => (
                <div
                    key={page._id}
                    onClick={(e) => handlePageClick(page._id, e)}
                    className={cn(
                        "transition-colors rounded-md",
                        selectedPages.includes(page._id) && "bg-primary/5 ring-1 ring-primary/20"
                    )}
                >
                    <PageItem
                        page={page as any}
                        level={level}
                        expanded={expanded[page._id]}
                        onExpand={() => toggleExpand(page._id)}
                        onAddChild={handleAddChild}
                        onArchive={handleArchive}
                        onMove={handleMove}
                        onDuplicate={handleDuplicate}
                        hasChildren={(page as any).hasChildren}
                    >
                        <PageTree
                            workspaceId={workspaceId}
                            parentId={page._id}
                            level={level + 1}
                        />
                    </PageItem>
                </div>
            ))}
        </div>
    )
}

function cn(...classes: any[]) {
    return classes.filter(Boolean).join(" ")
}

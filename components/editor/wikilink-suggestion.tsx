"use client"

import { useState, useEffect, useRef } from "react"
import { useQuery } from "convex/react"
import { api } from "@/convex/_generated/api"
import { Id } from "@/convex/_generated/dataModel"
import { cn } from "@/lib/utils"

interface WikiLinkSuggestionProps {
    workspaceId: Id<"workspaces">
    query: string
    onSelect: (title: string) => void
    onClose: () => void
    position: { top: number; left: number }
}

export function WikiLinkSuggestion({
    workspaceId,
    query,
    onSelect,
    onClose,
    position,
}: WikiLinkSuggestionProps) {
    const [selectedIndex, setSelectedIndex] = useState(0)
    const containerRef = useRef<HTMLDivElement>(null)

    // Fetch all pages in the workspace
    const pages = useQuery(api.pages.list, { workspaceId }) ?? []

    // Filter pages based on query
    const filteredPages = pages.filter((page) =>
        page.title.toLowerCase().includes(query.toLowerCase())
    )

    // Add "Create new page" option if query is not empty
    const suggestions = query.trim()
        ? [
            { type: "create" as const, title: query },
            ...filteredPages.map((page) => ({ type: "existing" as const, ...page })),
        ]
        : filteredPages.map((page) => ({ type: "existing" as const, ...page }))

    // Reset selected index when suggestions change
    useEffect(() => {
        setSelectedIndex(0)
    }, [query])

    // Handle keyboard navigation
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === "ArrowDown") {
                e.preventDefault()
                setSelectedIndex((prev) => (prev + 1) % suggestions.length)
            } else if (e.key === "ArrowUp") {
                e.preventDefault()
                setSelectedIndex((prev) => (prev - 1 + suggestions.length) % suggestions.length)
            } else if (e.key === "Enter") {
                e.preventDefault()
                if (suggestions[selectedIndex]) {
                    onSelect(suggestions[selectedIndex].title)
                }
            } else if (e.key === "Escape") {
                e.preventDefault()
                onClose()
            }
        }

        document.addEventListener("keydown", handleKeyDown)
        return () => document.removeEventListener("keydown", handleKeyDown)
    }, [selectedIndex, suggestions, onSelect, onClose])

    // Scroll selected item into view
    useEffect(() => {
        const container = containerRef.current
        if (!container) return

        const selectedElement = container.children[selectedIndex] as HTMLElement
        if (selectedElement) {
            selectedElement.scrollIntoView({ block: "nearest" })
        }
    }, [selectedIndex])

    if (suggestions.length === 0) {
        return null
    }

    return (
        <div
            ref={containerRef}
            className="fixed z-50 w-80 max-h-64 overflow-y-auto bg-background border border-border rounded-lg shadow-lg"
            style={{ top: position.top, left: position.left }}
        >
            {suggestions.map((suggestion, index) => (
                <button
                    key={suggestion.type === "create" ? `create-${suggestion.title}` : suggestion._id}
                    className={cn(
                        "w-full px-3 py-2 text-left text-sm hover:bg-accent transition-colors flex items-center gap-2",
                        index === selectedIndex && "bg-accent"
                    )}
                    onClick={() => onSelect(suggestion.title)}
                    onMouseEnter={() => setSelectedIndex(index)}
                >
                    {suggestion.type === "create" ? (
                        <>
                            <span className="text-muted-foreground">Create:</span>
                            <span className="font-medium">{suggestion.title}</span>
                        </>
                    ) : (
                        <>
                            <span className="text-lg">{suggestion.icon || "📄"}</span>
                            <span>{suggestion.title}</span>
                        </>
                    )}
                </button>
            ))}
        </div>
    )
}

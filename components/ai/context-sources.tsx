"use client"

import { IconLink } from "@tabler/icons-react"
import { Badge } from "@/components/ui/badge"
import { Doc } from "@/convex/_generated/dataModel"
import Link from "next/link"
import { useParams } from "next/navigation"

interface ContextSourcesProps {
    sources: Array<{ _id: string; title: string; slug: string }>
}

export function ContextSources({ sources }: ContextSourcesProps) {
    const params = useParams()

    if (sources.length === 0) return null

    return (
        <div className="border-t bg-muted/30 px-4 py-2">
            <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                <IconLink className="size-3" />
                Fuentes utilizadas:
            </div>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
                {sources.map((source) => (
                    <Link
                        key={source._id}
                        href={`/${params.workspaceSlug}/${source.slug}`}
                    >
                        <Badge
                            variant="secondary"
                            className="cursor-pointer bg-background/50 text-[10px] ring-1 ring-border transition-colors hover:bg-accent"
                        >
                            {source.title}
                        </Badge>
                    </Link>
                ))}
            </div>
        </div>
    )
}

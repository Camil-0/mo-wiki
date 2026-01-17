"use client"

import { IconCalendar, IconTag, IconUser } from "@tabler/icons-react"
import { format } from "date-fns"
import { es } from "date-fns/locale"
import { Badge } from "@/components/ui/badge"

interface PageMetadataProps {
    updatedAt: number
    updatedBy: string
    tags?: string[]
}

export function PageMetadata({
    updatedAt,
    updatedBy,
    tags = [],
}: PageMetadataProps) {
    return (
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-muted-foreground">
            <div className="flex items-center gap-1.5">
                <IconCalendar className="size-3.5" />
                <span>
                    Actualizado el {format(updatedAt, "d 'de' MMMM, yyyy", { locale: es })}
                </span>
            </div>

            <div className="flex items-center gap-1.5">
                <IconUser className="size-3.5" />
                <span className="truncate max-w-[120px]">Por {updatedBy}</span>
            </div>

            {tags.length > 0 && (
                <div className="flex items-center gap-1.5">
                    <IconTag className="size-3.5" />
                    <div className="flex flex-wrap gap-1">
                        {tags.map((tag) => (
                            <Badge
                                key={tag}
                                variant="outline"
                                className="px-1.5 py-0 text-[10px] lowercase"
                            >
                                {tag}
                            </Badge>
                        ))}
                    </div>
                </div>
            )}
        </div>
    )
}

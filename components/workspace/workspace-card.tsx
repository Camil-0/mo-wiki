"use client"

import Link from "next/link"
import { Card, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { IconChevronRight } from "@tabler/icons-react"
import { Doc } from "@/convex/_generated/dataModel"

interface WorkspaceCardProps {
    workspace: Doc<"workspaces"> & { role?: string }
}

export function WorkspaceCard({ workspace }: WorkspaceCardProps) {
    return (
        <Link href={`/${workspace.slug}`} className="group block h-full">
            <Card className="h-full cursor-pointer overflow-hidden border-border/50 bg-card/50 backdrop-blur-sm transition-all duration-300 hover:-translate-y-1 hover:border-primary/50 hover:bg-accent/30 hover:shadow-xl hover:shadow-primary/5">
                <CardHeader className="p-4 sm:p-6">
                    <div className="flex items-start justify-between">
                        <div className="flex items-center gap-4">
                            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-2xl text-primary transition-colors group-hover:bg-primary/20 sm:h-14 sm:w-14 sm:text-3xl">
                                {workspace.icon || "📁"}
                            </div>
                            <div className="min-w-0">
                                <CardTitle className="truncate text-lg font-bold sm:text-xl">
                                    {workspace.name}
                                </CardTitle>
                                <div className="mt-1 flex items-center gap-2">
                                    <Badge
                                        variant="secondary"
                                        className="bg-primary/5 text-[10px] font-semibold uppercase tracking-wider text-primary ring-1 ring-primary/20"
                                    >
                                        {workspace.role === "owner"
                                            ? "Propietario"
                                            : workspace.role === "editor"
                                                ? "Editor"
                                                : "Lector"}
                                    </Badge>
                                    <span className="text-[10px] text-muted-foreground">
                                        /{workspace.slug}
                                    </span>
                                </div>
                            </div>
                        </div>
                        <IconChevronRight className="size-5 text-muted-foreground/50 transition-transform group-hover:translate-x-1 group-hover:text-primary" />
                    </div>
                </CardHeader>
            </Card>
        </Link>
    )
}

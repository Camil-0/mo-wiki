"use client"

import { useQuery } from "convex/react"
import { api } from "@/convex/_generated/api"
import { useParams, useRouter } from "next/navigation"
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
    DropdownMenuSeparator,
    DropdownMenuLabel,
} from "@/components/ui/dropdown-menu"
import { Button } from "@/components/ui/button"
import { IconChevronDown, IconPlus, IconCheck } from "@tabler/icons-react"
import { cn } from "@/lib/utils"

export function WorkspaceSwitcher() {
    const router = useRouter()
    const params = useParams()
    const workspaces = useQuery(api.workspaces.list)

    const activeWorkspace = workspaces?.find(w => w?.slug === params.workspaceSlug)

    if (!workspaces) return null

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button
                    variant="ghost"
                    className="w-full justify-between gap-2 px-2 hover:bg-accent/50"
                >
                    <div className="flex items-center gap-2 overflow-hidden">
                        <span className="shrink-0 text-xl">
                            {activeWorkspace?.icon || "📁"}
                        </span>
                        <span className="truncate font-semibold">
                            {activeWorkspace?.name || "Seleccionar..."}
                        </span>
                    </div>
                    <IconChevronDown className="size-4 shrink-0 opacity-50" />
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-[var(--radix-dropdown-menu-trigger-width)] min-w-56" align="start">
                <DropdownMenuLabel className="text-xs text-muted-foreground">
                    Tus Workspaces
                </DropdownMenuLabel>
                {workspaces.map((workspace) => (
                    <DropdownMenuItem
                        key={workspace!._id}
                        onClick={() => router.push(`/${workspace!.slug}`)}
                        className="flex items-center justify-between gap-2 py-2"
                    >
                        <div className="flex items-center gap-2 overflow-hidden">
                            <span className="shrink-0 text-lg">{workspace!.icon || "📁"}</span>
                            <span className="truncate">{workspace!.name}</span>
                        </div>
                        {workspace!._id === activeWorkspace?._id && (
                            <IconCheck className="size-4 shrink-0 text-primary" />
                        )}
                    </DropdownMenuItem>
                ))}
                <DropdownMenuSeparator />
                <DropdownMenuItem
                    onClick={() => router.push("/new-workspace")}
                    className="gap-2 py-2"
                >
                    <div className="flex size-6 items-center justify-center rounded-md border bg-background">
                        <IconPlus className="size-3.5" />
                    </div>
                    <span className="font-medium text-muted-foreground">Nuevo workspace</span>
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    )
}

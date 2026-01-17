"use client"

import { useState } from "react"
import { Id } from "@/convex/_generated/dataModel"
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { IconUserPlus, IconCopy } from "@tabler/icons-react"
import { MemberManager } from "./member-manager"
import { toast } from "sonner"

interface ShareDialogProps {
    workspaceId: Id<"workspaces">
    buttonVariant?: "default" | "outline" | "ghost" | "secondary"
    buttonSize?: "default" | "sm" | "lg" | "icon"
    buttonClassName?: string
    showText?: boolean
    label?: string
}

export function ShareDialog({
    workspaceId,
    buttonVariant = "outline",
    buttonSize = "sm",
    buttonClassName,
    showText = true,
    label = "Invitar",
}: ShareDialogProps) {
    const [open, setOpen] = useState(false)

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button
                    variant={buttonVariant}
                    size={buttonSize}
                    className={buttonClassName}
                >
                    <IconUserPlus className={showText ? "mr-2 size-4" : "size-4"} />
                    {showText && label}
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[500px]">
                <DialogHeader>
                    <DialogTitle>Compartir Workspace</DialogTitle>
                    <DialogDescription>
                        Invita a otros usuarios a colaborar en este wiki.
                    </DialogDescription>
                </DialogHeader>
                <div className="mt-4">
                    <MemberManager workspaceId={workspaceId} />
                </div>
                <div className="mt-6 space-y-3 border-t pt-4">
                    <div className="flex items-center justify-between">
                        <p className="text-sm font-semibold">Enlace del Workspace</p>
                    </div>
                    <p className="text-xs text-muted-foreground">
                        Cualquier persona con el enlace podrá unirse como editor (esto es un acceso rápido).
                    </p>
                    <div className="flex gap-2">
                        <input
                            readOnly
                            value={`${typeof window !== "undefined" ? window.location.origin : ""}/join/${workspaceId}`}
                            className="flex-1 rounded-md border bg-muted px-3 py-1.5 text-xs text-muted-foreground outline-none"
                        />
                        <Button
                            size="sm"
                            variant="secondary"
                            className="h-8"
                            onClick={() => {
                                const url = `${window.location.origin}/join/${workspaceId}`
                                navigator.clipboard.writeText(url)
                                toast.success("Enlace copiado al portapapeles")
                            }}
                        >
                            <IconCopy className="mr-2 size-3.5" />
                            Copiar
                        </Button>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    )
}

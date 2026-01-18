"use client"

import { useState } from "react"
import { useMutation, useQuery } from "convex/react"
import { api } from "@/convex/_generated/api"
import { Id } from "@/convex/_generated/dataModel"
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
    DialogFooter,
} from "@/components/ui/dialog"
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { IconSettings, IconTrash, IconAlertTriangle } from "@tabler/icons-react"
import { toast } from "sonner"
import { useRouter } from "next/navigation"
import { MemberManager } from "./member-manager"

interface WorkspaceSettingsProps {
    workspaceId: Id<"workspaces">
    workspaceName: string
    isOwner: boolean
    buttonVariant?: "default" | "outline" | "ghost" | "secondary"
    buttonSize?: "default" | "sm" | "lg" | "icon"
    buttonClassName?: string
    showText?: boolean
}

export function WorkspaceSettings({
    workspaceId,
    workspaceName,
    isOwner,
    buttonVariant = "ghost",
    buttonSize = "icon",
    buttonClassName,
    showText = false,
}: WorkspaceSettingsProps) {
    const router = useRouter()
    const [open, setOpen] = useState(false)
    const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
    const [confirmName, setConfirmName] = useState("")
    const [isDeleting, setIsDeleting] = useState(false)

    const deleteWorkspace = useMutation(api.workspaces.deleteWorkspace)
    const updateWorkspace = useMutation(api.workspaces.update)

    const [name, setName] = useState(workspaceName)
    const [isSaving, setIsSaving] = useState(false)

    const handleSave = async () => {
        if (!name.trim()) return

        setIsSaving(true)
        try {
            await updateWorkspace({ workspaceId, name: name.trim() })
            toast.success("Workspace actualizado")
        } catch (error) {
            toast.error("Error al actualizar: " + (error as Error).message)
        } finally {
            setIsSaving(false)
        }
    }

    const handleDelete = async () => {
        if (confirmName !== workspaceName) {
            toast.error("El nombre no coincide")
            return
        }

        setIsDeleting(true)
        try {
            await deleteWorkspace({ workspaceId })
            toast.success("Workspace eliminado")
            setDeleteDialogOpen(false)
            setOpen(false)
            router.push("/")
        } catch (error) {
            toast.error("Error al eliminar: " + (error as Error).message)
        } finally {
            setIsDeleting(false)
        }
    }

    return (
        <>
            <Dialog open={open} onOpenChange={setOpen}>
                <DialogTrigger asChild>
                    <Button
                        variant={buttonVariant}
                        size={buttonSize}
                        className={buttonClassName}
                    >
                        <IconSettings className={showText ? "mr-2 size-4" : "size-4"} />
                        {showText && "Configuración"}
                    </Button>
                </DialogTrigger>
                <DialogContent className="sm:max-w-[550px] max-h-[85vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>Configuración del Workspace</DialogTitle>
                        <DialogDescription>
                            Administra la configuración y los miembros de este workspace.
                        </DialogDescription>
                    </DialogHeader>

                    <div className="space-y-6 py-4">
                        {/* General Settings */}
                        <div className="space-y-4">
                            <h3 className="text-sm font-semibold">General</h3>
                            <div className="space-y-2">
                                <Label htmlFor="workspace-name">Nombre del Workspace</Label>
                                <div className="flex gap-2">
                                    <Input
                                        id="workspace-name"
                                        value={name}
                                        onChange={(e) => setName(e.target.value)}
                                        disabled={!isOwner || isSaving}
                                    />
                                    {isOwner && (
                                        <Button
                                            onClick={handleSave}
                                            disabled={isSaving || name === workspaceName}
                                        >
                                            Guardar
                                        </Button>
                                    )}
                                </div>
                                {!isOwner && (
                                    <p className="text-xs text-muted-foreground">
                                        Solo el propietario puede cambiar el nombre.
                                    </p>
                                )}
                            </div>
                        </div>

                        {/* Members */}
                        <div className="space-y-4">
                            <h3 className="text-sm font-semibold">Miembros</h3>
                            <MemberManager workspaceId={workspaceId} />
                        </div>

                        {/* Danger Zone - Only for owner */}
                        {isOwner && (
                            <div className="space-y-4 border-t pt-4">
                                <h3 className="text-sm font-semibold text-destructive flex items-center gap-2">
                                    <IconAlertTriangle className="size-4" />
                                    Zona de Peligro
                                </h3>
                                <div className="rounded-lg border border-destructive/50 bg-destructive/5 p-4">
                                    <div className="flex items-start justify-between gap-4">
                                        <div>
                                            <p className="text-sm font-medium">Eliminar Workspace</p>
                                            <p className="text-xs text-muted-foreground mt-1">
                                                Esta acción eliminará permanentemente el workspace, todas sus páginas, tableros y datos asociados. Esta acción no se puede deshacer.
                                            </p>
                                        </div>
                                        <Button
                                            variant="destructive"
                                            size="sm"
                                            onClick={() => setDeleteDialogOpen(true)}
                                        >
                                            <IconTrash className="mr-2 size-4" />
                                            Eliminar
                                        </Button>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                </DialogContent>
            </Dialog>

            {/* Delete Confirmation Dialog */}
            <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle className="flex items-center gap-2 text-destructive">
                            <IconAlertTriangle className="size-5" />
                            Eliminar Workspace
                        </AlertDialogTitle>
                        <AlertDialogDescription className="space-y-3">
                            <p>
                                Esta acción es <strong>permanente e irreversible</strong>. Se eliminarán:
                            </p>
                            <ul className="list-disc list-inside text-sm space-y-1 text-muted-foreground">
                                <li>Todas las páginas y su contenido</li>
                                <li>Todos los tableros Kanban y sus tareas</li>
                                <li>Todos los miembros serán removidos</li>
                                <li>Todas las notificaciones asociadas</li>
                            </ul>
                            <div className="pt-2">
                                <Label htmlFor="confirm-name" className="text-foreground">
                                    Para confirmar, escribe el nombre del workspace: <strong>{workspaceName}</strong>
                                </Label>
                                <Input
                                    id="confirm-name"
                                    className="mt-2"
                                    placeholder={workspaceName}
                                    value={confirmName}
                                    onChange={(e) => setConfirmName(e.target.value)}
                                />
                            </div>
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel onClick={() => setConfirmName("")}>
                            Cancelar
                        </AlertDialogCancel>
                        <Button
                            variant="destructive"
                            onClick={handleDelete}
                            disabled={confirmName !== workspaceName || isDeleting}
                        >
                            {isDeleting ? "Eliminando..." : "Eliminar Workspace"}
                        </Button>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </>
    )
}

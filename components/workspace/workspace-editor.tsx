"use client"

import { useState } from "react"
import { useMutation } from "convex/react"
import { api } from "@/convex/_generated/api"
import { Id } from "@/convex/_generated/dataModel"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { IconCheck, IconX, IconPencil } from "@tabler/icons-react"
import { toast } from "sonner"
import { SimpleEmojiPicker } from "@/components/ui/simple-emoji-picker"
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from "@/components/ui/popover"

interface WorkspaceEditorProps {
    workspaceId: Id<"workspaces">
    currentName: string
    currentIcon?: string
    canEdit: boolean
}

export function WorkspaceEditor({
    workspaceId,
    currentName,
    currentIcon,
    canEdit,
}: WorkspaceEditorProps) {
    const [isEditing, setIsEditing] = useState(false)
    const [name, setName] = useState(currentName)
    const [icon, setIcon] = useState(currentIcon || "📁")
    const [showEmojiPicker, setShowEmojiPicker] = useState(false)

    const updateWorkspace = useMutation(api.workspaces.update)

    const handleSave = async () => {
        if (!name.trim()) {
            toast.error("El nombre no puede estar vacío")
            return
        }

        try {
            await updateWorkspace({
                workspaceId,
                name: name.trim(),
                icon,
            })
            toast.success("Workspace actualizado")
            setIsEditing(false)
        } catch (error) {
            toast.error("Error al actualizar el workspace")
            console.error(error)
        }
    }

    const handleCancel = () => {
        setName(currentName)
        setIcon(currentIcon || "📁")
        setIsEditing(false)
    }

    if (!canEdit) {
        return (
            <div className="flex items-center gap-3 sm:gap-4">
                <span className="text-3xl sm:text-4xl">{currentIcon || "📁"}</span>
                <div className="min-w-0">
                    <p className="truncate font-medium">{currentName}</p>
                </div>
            </div>
        )
    }

    if (!isEditing) {
        return (
            <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 sm:gap-4">
                    <span className="text-3xl sm:text-4xl">{currentIcon || "📁"}</span>
                    <div className="min-w-0">
                        <p className="truncate font-medium">{currentName}</p>
                    </div>
                </div>
                <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setIsEditing(true)}
                    className="shrink-0"
                >
                    <IconPencil className="size-4" />
                    <span className="ml-2 hidden sm:inline">Editar</span>
                </Button>
            </div>
        )
    }

    return (
        <div className="space-y-4">
            <div className="flex items-start gap-3">
                <Popover open={showEmojiPicker} onOpenChange={setShowEmojiPicker}>
                    <PopoverTrigger asChild>
                        <button
                            className="text-3xl sm:text-4xl hover:bg-accent rounded-lg p-2 transition-colors"
                            type="button"
                        >
                            {icon}
                        </button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0 border-0" align="start">
                        <SimpleEmojiPicker
                            onSelect={(emoji) => {
                                setIcon(emoji)
                                setShowEmojiPicker(false)
                            }}
                        />
                    </PopoverContent>
                </Popover>

                <div className="flex-1 space-y-2">
                    <Label htmlFor="workspace-name">Nombre del workspace</Label>
                    <Input
                        id="workspace-name"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Mi Workspace"
                        className="max-w-md"
                    />
                </div>
            </div>

            <div className="flex gap-2">
                <Button onClick={handleSave} size="sm">
                    <IconCheck className="size-4 mr-2" />
                    Guardar
                </Button>
                <Button onClick={handleCancel} variant="outline" size="sm">
                    <IconX className="size-4 mr-2" />
                    Cancelar
                </Button>
            </div>
        </div>
    )
}

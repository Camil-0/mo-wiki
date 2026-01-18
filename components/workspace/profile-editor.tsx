"use client"

import { useState } from "react"
import { useQuery, useMutation } from "convex/react"
import { api } from "@/convex/_generated/api"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar"
import { IconCheck, IconLoader2 } from "@tabler/icons-react"
import { toast } from "sonner"

export function ProfileEditor() {
    const currentUser = useQuery(api.users.getCurrentUser)
    const updateProfile = useMutation(api.users.updateProfile)

    const [name, setName] = useState("")
    const [username, setUsername] = useState("")
    const [isSaving, setIsSaving] = useState(false)
    const [initialized, setInitialized] = useState(false)

    // Initialize form with current values when data loads
    if (currentUser && !initialized) {
        setName(currentUser.name || "")
        setUsername(currentUser.username || "")
        setInitialized(true)
    }

    const handleSave = async () => {
        setIsSaving(true)
        try {
            await updateProfile({
                name: name || undefined,
                username: username || undefined
            })
            toast.success("Perfil actualizado")
        } catch (error: any) {
            toast.error(error.message || "Error al guardar")
        } finally {
            setIsSaving(false)
        }
    }

    if (!currentUser) {
        return (
            <div className="animate-pulse space-y-4">
                <div className="h-10 w-full bg-muted rounded" />
                <div className="h-10 w-full bg-muted rounded" />
            </div>
        )
    }

    return (
        <div className="space-y-6">
            {/* Avatar */}
            <div className="flex items-center gap-4">
                <Avatar className="size-16">
                    <AvatarImage src={currentUser.avatar} />
                    <AvatarFallback className="text-lg">
                        {(currentUser.name || currentUser.email || "U").slice(0, 2).toUpperCase()}
                    </AvatarFallback>
                </Avatar>
                <div>
                    <p className="text-sm font-medium">{currentUser.email}</p>
                    <p className="text-xs text-muted-foreground">
                        Tu avatar se sincroniza desde tu cuenta de Clerk
                    </p>
                </div>
            </div>

            {/* Name */}
            <div className="space-y-2">
                <Label htmlFor="name">Nombre</Label>
                <Input
                    id="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Tu nombre completo"
                />
            </div>

            {/* Username */}
            <div className="space-y-2">
                <Label htmlFor="username">Nombre de usuario</Label>
                <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">@</span>
                    <Input
                        id="username"
                        value={username}
                        onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))}
                        placeholder="mi_usuario"
                        className="pl-7"
                    />
                </div>
                <p className="text-xs text-muted-foreground">
                    Tu nombre de usuario único. Solo letras, números y guiones bajos.
                </p>
            </div>

            {/* Save button */}
            <Button onClick={handleSave} disabled={isSaving}>
                {isSaving ? (
                    <IconLoader2 className="mr-2 size-4 animate-spin" />
                ) : (
                    <IconCheck className="mr-2 size-4" />
                )}
                Guardar cambios
            </Button>
        </div>
    )
}

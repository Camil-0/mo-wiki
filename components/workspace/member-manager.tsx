"use client"

import { useMutation, useQuery } from "convex/react"
import { api } from "@/convex/_generated/api"
import { Id } from "@/convex/_generated/dataModel"
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import {
    IconUserPlus,
    IconTrash,
    IconShield,
    IconUser,
} from "@tabler/icons-react"
import { toast } from "sonner"
import { useState } from "react"
import { Input } from "@/components/ui/input"

interface MemberManagerProps {
    workspaceId: Id<"workspaces">
}

export function MemberManager({ workspaceId }: MemberManagerProps) {
    const members = useQuery(api.workspaces.getMembers, { workspaceId })
    const inviteUser = useMutation(api.workspaces.inviteUser)
    const removeMember = useMutation(api.workspaces.removeMember)

    const [newMemberId, setNewMemberId] = useState("")
    const [isSubmitting, setIsSubmitting] = useState(false)

    const handleAddMember = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!newMemberId.trim()) return

        setIsSubmitting(true)
        try {
            await inviteUser({
                workspaceId,
                emailOrId: newMemberId,
                role: "editor",
            })
            setNewMemberId("")
            toast.success("Invitación enviada")
        } catch (error) {
            toast.error("Error al invitar usuario: " + (error as Error).message)
        } finally {
            setIsSubmitting(false)
        }
    }

    const handleRemoveMember = async (userId: string) => {
        try {
            await removeMember({ workspaceId, userId })
            toast.success("Miembro eliminado")
        } catch (error) {
            toast.error("Error al eliminar miembro")
        }
    }

    if (!members) return null

    return (
        <Card>
            <CardHeader>
                <CardTitle>Miembros del Workspace</CardTitle>
                <CardDescription>
                    Gestiona quién tiene acceso a este wiki
                </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
                <form onSubmit={handleAddMember} className="flex gap-2">
                    <Input
                        placeholder="Email del usuario (o Clerk ID)"
                        value={newMemberId}
                        onChange={(e) => setNewMemberId(e.target.value)}
                        disabled={isSubmitting}
                    />
                    <Button type="submit" disabled={isSubmitting}>
                        <IconUserPlus className="mr-2 size-4" />
                        Invitar
                    </Button>
                </form>

                <div className="space-y-4">
                    {members.map((member) => (
                        <div
                            key={member._id}
                            className="flex items-center justify-between rounded-lg border p-3"
                        >
                            <div className="flex items-center gap-3">
                                <div className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted">
                                    {(member as any).avatar ? (
                                        <img src={(member as any).avatar} alt="" className="size-full object-cover" />
                                    ) : member.role === "owner" ? (
                                        <IconShield className="size-4 text-primary" />
                                    ) : (
                                        <IconUser className="size-4" />
                                    )}
                                </div>
                                <div className="min-w-0">
                                    <div className="flex items-center gap-2">
                                        <p className="truncate text-sm font-medium">
                                            {(member as any).name || (member as any).email || member.userId || "Usuario"}
                                        </p>
                                        {(member as any).isPending && (
                                            <span className="rounded bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-bold uppercase text-amber-500">
                                                Pendiente
                                            </span>
                                        )}
                                    </div>
                                    <p className="truncate text-xs text-muted-foreground capitalize">
                                        {member.role} {(member as any).email && `• ${(member as any).email}`}
                                    </p>
                                </div>
                            </div>

                            {member.role !== "owner" && (
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    className="size-8 text-destructive hover:bg-destructive/10 hover:text-destructive"
                                    onClick={() => handleRemoveMember(member.userId)}
                                >
                                    <IconTrash className="size-4" />
                                </Button>
                            )}
                        </div>
                    ))}
                </div>
            </CardContent>
        </Card>
    )
}

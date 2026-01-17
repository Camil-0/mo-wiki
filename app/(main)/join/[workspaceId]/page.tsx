"use client"

import { useMutation, useQuery } from "convex/react"
import { api } from "@/convex/_generated/api"
import { Id } from "@/convex/_generated/dataModel"
import { useParams, useRouter } from "next/navigation"
import { useEffect, useState } from "react"
import { LoadingSkeleton, PageContainer } from "@/components/shared"
import { Button } from "@/components/ui/button"
import { toast } from "sonner"
import { IconArrowRight, IconBook2 } from "@tabler/icons-react"

export default function JoinPage() {
    const params = useParams()
    const router = useRouter()
    const workspaceId = params.workspaceId as Id<"workspaces">

    const [isJoining, setIsJoining] = useState(false)
    const join = useMutation(api.workspaces.joinWorkspace)

    // Optional: Fetch workspace name to show a confirmation
    // We can't use getBySlug here easily, but we can add a getById
    const workspace = useQuery(api.workspaces.getById, { workspaceId })

    const handleJoin = async () => {
        setIsJoining(true)
        try {
            await join({ workspaceId })
            toast.success("Te has unido al workspace")
            if (workspace) {
                router.push(`/${workspace.slug}`)
            } else {
                router.push("/")
            }
        } catch (error) {
            toast.error("Error al unirse: " + (error as Error).message)
            setIsJoining(false)
        }
    }

    if (workspace === undefined) {
        return (
            <PageContainer>
                <div className="flex flex-col items-center justify-center space-y-4 pt-20">
                    <LoadingSkeleton variant="page-content" />
                </div>
            </PageContainer>
        )
    }

    if (workspace === null) {
        return (
            <PageContainer>
                <div className="flex flex-col items-center justify-center space-y-4 pt-20 text-center">
                    <h1 className="text-2xl font-bold">Workspace no encontrado</h1>
                    <p className="text-muted-foreground">El enlace de invitación puede haber expirado o ser incorrecto.</p>
                    <Button onClick={() => router.push("/")} variant="outline">
                        Volver al inicio
                    </Button>
                </div>
            </PageContainer>
        )
    }

    return (
        <PageContainer>
            <div className="mx-auto flex max-w-md flex-col items-center justify-center space-y-8 pt-20 text-center">
                <div className="flex size-20 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                    <IconBook2 className="size-10" />
                </div>

                <div className="space-y-2">
                    <h1 className="text-3xl font-bold">Únete a {workspace.name}</h1>
                    <p className="text-muted-foreground">
                        Has sido invitado a colaborar en este wiki de CoinEstate.
                    </p>
                </div>

                <Button
                    size="lg"
                    className="w-full"
                    onClick={handleJoin}
                    disabled={isJoining}
                >
                    {isJoining ? "Uniéndose..." : "Aceptar invitación"}
                    <IconArrowRight className="ml-2 size-4" />
                </Button>

                <p className="text-xs text-muted-foreground">
                    Te unirás con el rol de <strong>Editor</strong>.
                </p>
            </div>
        </PageContainer>
    )
}

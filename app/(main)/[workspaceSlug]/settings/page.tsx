"use client"

import { useState } from "react"
import { useQuery, useMutation } from "convex/react"
import { api } from "@/convex/_generated/api"
import { useParams, useRouter } from "next/navigation"
import { IconUsers, IconSettings, IconUser, IconAlertTriangle, IconTrash } from "@tabler/icons-react"
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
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
import { MemberManager } from "@/components/workspace/member-manager"
import { ProfileEditor } from "@/components/workspace/profile-editor"
import {
  PageContainer,
  BackButton,
  LoadingSkeleton,
} from "@/components/shared"
import { toast } from "sonner"

import { WorkspaceEditor } from "@/components/workspace/workspace-editor"

export default function SettingsPage() {
  const params = useParams()
  const router = useRouter()
  const workspaceSlug = params.workspaceSlug as string

  const workspace = useQuery(api.workspaces.getBySlug, { slug: workspaceSlug })
  const deleteWorkspace = useMutation(api.workspaces.deleteWorkspace)

  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [confirmName, setConfirmName] = useState("")
  const [isDeleting, setIsDeleting] = useState(false)

  if (!workspace) {
    return (
      <PageContainer size="lg">
        <LoadingSkeleton variant="page-header" />
        <LoadingSkeleton variant="form" />
      </PageContainer>
    )
  }

  const getRoleLabel = (role: string) => {
    switch (role) {
      case "owner":
        return "Propietario"
      case "editor":
        return "Editor"
      default:
        return "Lector"
    }
  }

  const canEdit = workspace.role === "owner" || workspace.role === "editor"
  const isOwner = workspace.role === "owner"

  const handleDelete = async () => {
    if (confirmName !== workspace.name) {
      toast.error("El nombre no coincide")
      return
    }

    setIsDeleting(true)
    try {
      await deleteWorkspace({ workspaceId: workspace._id })
      toast.success("Workspace eliminado")
      setDeleteDialogOpen(false)
      router.push("/")
    } catch (error) {
      toast.error("Error al eliminar: " + (error as Error).message)
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <PageContainer size="lg">
      <BackButton href={`/${workspaceSlug}`} />

      <div className="mb-6 sm:mb-8">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          Configuración
        </h1>
        <p className="text-sm text-muted-foreground sm:text-base">
          Administra tu workspace y miembros
        </p>
      </div>

      {/* Workspace Info */}
      <Card className="mb-4 sm:mb-6">
        <CardHeader className="px-4 pt-4 sm:px-6 sm:pt-6">
          <div className="flex items-center gap-2">
            <IconSettings className="size-4 sm:size-5" />
            <CardTitle className="text-base sm:text-lg">
              Información del Workspace
            </CardTitle>
          </div>
        </CardHeader>
        <CardContent className="space-y-4 px-4 pb-4 sm:px-6 sm:pb-6">
          <WorkspaceEditor
            workspaceId={workspace._id}
            currentName={workspace.name}
            currentIcon={workspace.icon}
            canEdit={canEdit}
          />
          <div className="pt-2 border-t">
            <p className="text-xs text-muted-foreground sm:text-sm">Slug</p>
            <p className="text-sm font-mono text-muted-foreground">
              /{workspace.slug}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground sm:text-sm">Tu rol</p>
            <Badge variant="outline" className="mt-1">
              {getRoleLabel(workspace.role)}
            </Badge>
          </div>
        </CardContent>
      </Card>

      {/* Members Management */}
      <MemberManager workspaceId={workspace._id} />

      {/* User Profile */}
      <Card className="mt-4 sm:mt-6">
        <CardHeader className="px-4 pt-4 sm:px-6 sm:pt-6">
          <div className="flex items-center gap-2">
            <IconUser className="size-4 sm:size-5" />
            <CardTitle className="text-base sm:text-lg">
              Tu Perfil
            </CardTitle>
          </div>
          <CardDescription>
            Configura tu nombre y nombre de usuario para que otros puedan identificarte
          </CardDescription>
        </CardHeader>
        <CardContent className="px-4 pb-4 sm:px-6 sm:pb-6">
          <ProfileEditor />
        </CardContent>
      </Card>

      {/* Danger Zone - Only for owner */}
      {isOwner && (
        <Card className="mt-4 sm:mt-6 border-destructive/50">
          <CardHeader className="px-4 pt-4 sm:px-6 sm:pt-6">
            <div className="flex items-center gap-2 text-destructive">
              <IconAlertTriangle className="size-4 sm:size-5" />
              <CardTitle className="text-base sm:text-lg text-destructive">
                Zona de Peligro
              </CardTitle>
            </div>
            <CardDescription>
              Acciones irreversibles que afectan permanentemente al workspace
            </CardDescription>
          </CardHeader>
          <CardContent className="px-4 pb-4 sm:px-6 sm:pb-6">
            <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4">
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                <div>
                  <p className="text-sm font-medium">Eliminar Workspace</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Esta acción eliminará permanentemente el workspace, todas sus páginas, tableros, tareas y datos asociados. Esta acción no se puede deshacer.
                  </p>
                </div>
                <Button
                  variant="destructive"
                  size="sm"
                  className="shrink-0"
                  onClick={() => setDeleteDialogOpen(true)}
                >
                  <IconTrash className="mr-2 size-4" />
                  Eliminar Workspace
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-destructive">
              <IconAlertTriangle className="size-5" />
              Eliminar Workspace
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-3">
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
                    Para confirmar, escribe el nombre del workspace: <strong>{workspace.name}</strong>
                  </Label>
                  <Input
                    id="confirm-name"
                    className="mt-2"
                    placeholder={workspace.name}
                    value={confirmName}
                    onChange={(e) => setConfirmName(e.target.value)}
                  />
                </div>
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
              disabled={confirmName !== workspace.name || isDeleting}
            >
              {isDeleting ? "Eliminando..." : "Eliminar Workspace"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </PageContainer>
  )
}



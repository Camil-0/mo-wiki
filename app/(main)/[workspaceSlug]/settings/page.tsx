"use client"

import { useQuery } from "convex/react"
import { api } from "@/convex/_generated/api"
import { useParams } from "next/navigation"
import { IconUsers, IconSettings, IconUser } from "@tabler/icons-react"
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { MemberManager } from "@/components/workspace/member-manager"
import { ProfileEditor } from "@/components/workspace/profile-editor"
import {
  PageContainer,
  BackButton,
  LoadingSkeleton,
} from "@/components/shared"

import { WorkspaceEditor } from "@/components/workspace/workspace-editor"

export default function SettingsPage() {
  const params = useParams()
  const workspaceSlug = params.workspaceSlug as string

  const workspace = useQuery(api.workspaces.getBySlug, { slug: workspaceSlug })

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
    </PageContainer>
  )
}



"use client"

import { useQuery } from "convex/react"
import { api } from "@/convex/_generated/api"
import Link from "next/link"
import { IconPlus, IconFolder } from "@tabler/icons-react"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card"
import { WorkspaceCard } from "@/components/workspace/workspace-card"
import {
  PageContainer,
  PageHeader,
  EmptyState,
  LoadingSkeleton,
} from "@/components/shared"

export default function HomePage() {
  const workspaces = useQuery(api.workspaces.list)

  if (workspaces === undefined) {
    return (
      <PageContainer>
        <LoadingSkeleton variant="page-header" />
        <LoadingSkeleton variant="card-grid" />
      </PageContainer>
    )
  }

  return (
    <PageContainer>
      <PageHeader
        title="Mis Workspaces"
        description="Selecciona un workspace o crea uno nuevo"
      >
        <Button asChild>
          <Link href="/new-workspace">
            <IconPlus className="mr-2 size-4" />
            <span className="hidden sm:inline">Nuevo Workspace</span>
            <span className="sm:hidden">Nuevo</span>
          </Link>
        </Button>
      </PageHeader>

      {workspaces.length === 0 ? (
        <EmptyState
          icon={<IconFolder className="size-6 text-primary" />}
          title="No tienes workspaces"
          description="Crea tu primer workspace para comenzar a documentar"
          action={{
            label: "Crear Workspace",
            href: "/new-workspace",
            icon: <IconPlus className="mr-2 size-4" />,
          }}
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
          {workspaces.map((workspace) => (
            <WorkspaceCard key={workspace!._id} workspace={workspace!} />
          ))}
        </div>
      )}
    </PageContainer>
  )
}

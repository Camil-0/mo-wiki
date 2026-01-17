"use client"

import { useState } from "react"
import { useQuery, useMutation } from "convex/react"
import { api } from "@/convex/_generated/api"
import { Id } from "@/convex/_generated/dataModel"
import { useParams, useRouter } from "next/navigation"
import Link from "next/link"
import { IconLoader2, IconTemplate } from "@tabler/icons-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from "@/components/ui/card"
import { TemplateSelector } from "@/components/templates/template-selector"
import { TemplateForm } from "@/components/templates/template-form"
import { toast } from "sonner"
import { PageContainer, BackButton, IconPicker } from "@/components/shared"

const PAGE_EMOJI_OPTIONS = [
  "📄", "📝", "📋", "📌", "📎",
  "💡", "💰", "💎", "🏠", "🏗️",
  "📊", "📈", "📉", "🎯", "🔑",
]

export default function NewPagePage() {
  const params = useParams()
  const router = useRouter()
  const workspaceSlug = params.workspaceSlug as string

  const workspace = useQuery(api.workspaces.getBySlug, { slug: workspaceSlug })
  const pages = useQuery(
    api.pages.list,
    workspace ? { workspaceId: workspace._id } : "skip"
  )
  const createPage = useMutation(api.pages.create)

  const [title, setTitle] = useState("")
  const [icon, setIcon] = useState("📄")
  const [parentId, setParentId] = useState<Id<"pages"> | undefined>(undefined)
  const [isLoading, setIsLoading] = useState(false)
  const [showTemplateSelector, setShowTemplateSelector] = useState(false)
  const [selectedTemplateId, setSelectedTemplateId] = useState<Id<"templates"> | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!workspace) {
      toast.error("Workspace no encontrado")
      return
    }

    if (!title.trim()) {
      toast.error("El título es requerido")
      return
    }

    setIsLoading(true)

    try {
      const result = await createPage({
        workspaceId: workspace._id,
        title: title.trim(),
        icon,
        parentId,
      })
      toast.success("Página creada")
      router.push(`/${workspaceSlug}/${result.slug}`)
    } catch (error) {
      console.error(error)
      toast.error("Error al crear página")
    } finally {
      setIsLoading(false)
    }
  }

  const canCreate = workspace?.role === "owner" || workspace?.role === "editor"

  if (workspace && !canCreate) {
    return (
      <PageContainer size="md">
        <Card>
          <CardHeader className="text-center">
            <CardTitle>Acceso denegado</CardTitle>
            <CardDescription>
              No tienes permisos para crear páginas en este workspace
            </CardDescription>
          </CardHeader>
          <CardFooter className="justify-center">
            <Button asChild>
              <Link href={`/${workspaceSlug}`}>Volver</Link>
            </Button>
          </CardFooter>
        </Card>
      </PageContainer>
    )
  }

  return (
    <PageContainer size="md">
      <BackButton href={`/${workspaceSlug}`} />

      {/* Template button */}
      <Button
        variant="outline"
        className="mb-4 w-full sm:mb-6"
        onClick={() => setShowTemplateSelector(true)}
      >
        <IconTemplate className="mr-2 size-4" />
        Usar un Template
      </Button>

      <Card>
        <CardHeader className="space-y-1 px-4 pt-4 sm:px-6 sm:pt-6">
          <CardTitle className="text-xl sm:text-2xl">Nueva Página en Blanco</CardTitle>
          <CardDescription className="text-sm">
            Crea una nueva página desde cero
          </CardDescription>
        </CardHeader>
        <form onSubmit={handleSubmit}>
          <CardContent className="space-y-4 px-4 sm:space-y-6 sm:px-6">
            <div className="space-y-2">
              <Label>Icono</Label>
              <IconPicker
                value={icon}
                onChange={setIcon}
                options={PAGE_EMOJI_OPTIONS}
                disabled={isLoading}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="title">Título de la página</Label>
              <Input
                id="title"
                placeholder="Mi nueva página"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                disabled={isLoading}
                autoFocus
              />
            </div>

            <div className="space-y-2">
              <Label>Página padre (opcional)</Label>
              <Select
                value={parentId ?? "none"}
                onValueChange={(value) =>
                  setParentId(value === "none" ? undefined : (value as Id<"pages">))
                }
                disabled={isLoading}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Sin padre (raíz)" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Sin padre (raíz)</SelectItem>
                  {pages?.map((page) => (
                    <SelectItem key={page._id} value={page._id}>
                      {page.icon} {page.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                Selecciona una página padre para crear jerarquía
              </p>
            </div>
          </CardContent>
          <CardFooter className="px-4 pb-4 sm:px-6 sm:pb-6">
            <Button type="submit" className="w-full" disabled={isLoading || !workspace}>
              {isLoading && <IconLoader2 className="mr-2 size-4 animate-spin" />}
              Crear Página
            </Button>
          </CardFooter>
        </form>
      </Card>

      {/* Template Selector Modal */}
      {workspace && (
        <TemplateSelector
          open={showTemplateSelector}
          onOpenChange={setShowTemplateSelector}
          workspaceId={workspace._id}
          onSelectTemplate={(templateId) => {
            setSelectedTemplateId(templateId)
          }}
          onSelectBlank={() => {
            document.getElementById("title")?.focus()
          }}
        />
      )}

      {/* Template Form Modal */}
      {workspace && selectedTemplateId && (
        <TemplateForm
          open={!!selectedTemplateId}
          onOpenChange={(open) => {
            if (!open) setSelectedTemplateId(null)
          }}
          templateId={selectedTemplateId}
          workspaceId={workspace._id}
          workspaceSlug={workspaceSlug}
        />
      )}
    </PageContainer>
  )
}

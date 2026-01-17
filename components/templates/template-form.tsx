"use client"

import { useState } from "react"
import { useQuery, useMutation } from "convex/react"
import { api } from "@/convex/_generated/api"
import { Id } from "@/convex/_generated/dataModel"
import { useRouter } from "next/navigation"
import { IconLoader2 } from "@tabler/icons-react"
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
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog"
import { toast } from "sonner"

interface TemplateFormProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  templateId: Id<"templates">
  workspaceId: Id<"workspaces">
  workspaceSlug: string
}

interface FieldSchema {
  name: string
  type: "text" | "date" | "select" | "multiselect"
  label: string
  required: boolean
  options?: string[]
}

export function TemplateForm({
  open,
  onOpenChange,
  templateId,
  workspaceId,
  workspaceSlug,
}: TemplateFormProps) {
  const router = useRouter()
  const template = useQuery(api.templates.get, { templateId })
  const createPage = useMutation(api.pages.create)

  const [title, setTitle] = useState("")
  const [formData, setFormData] = useState<Record<string, string>>({})
  const [isLoading, setIsLoading] = useState(false)

  const fields = (template?.frontmatterSchema as { fields: FieldSchema[] })
    ?.fields || []

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!title.trim()) {
      toast.error("El título es requerido")
      return
    }

    // Validate required fields
    for (const field of fields) {
      if (field.required && !formData[field.name]) {
        toast.error(`${field.label} es requerido`)
        return
      }
    }

    setIsLoading(true)

    try {
      // Build content with template + frontmatter
      const content = template?.contentTemplate || ""

      const result = await createPage({
        workspaceId,
        title: title.trim(),
        content,
        icon: template?.icon,
      })

      toast.success("Página creada desde template")
      onOpenChange(false)
      router.push(`/${workspaceSlug}/${result.slug}`)
    } catch (error) {
      console.error(error)
      toast.error("Error al crear página")
    } finally {
      setIsLoading(false)
    }
  }

  const updateField = (name: string, value: string) => {
    setFormData((prev) => ({ ...prev, [name]: value }))
  }

  if (!template) {
    return null
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <span>{template.icon}</span>
            <span>Crear {template.name}</span>
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Page title */}
          <div className="space-y-2">
            <Label htmlFor="title">Título de la página *</Label>
            <Input
              id="title"
              placeholder="Ej: Decisión sobre pricing Q1"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              disabled={isLoading}
              autoFocus
            />
          </div>

          {/* Dynamic fields from schema */}
          {fields.map((field) => (
            <div key={field.name} className="space-y-2">
              <Label htmlFor={field.name}>
                {field.label}
                {field.required && " *"}
              </Label>

              {field.type === "text" && (
                <Input
                  id={field.name}
                  value={formData[field.name] || ""}
                  onChange={(e) => updateField(field.name, e.target.value)}
                  disabled={isLoading}
                />
              )}

              {field.type === "date" && (
                <Input
                  id={field.name}
                  type="date"
                  value={formData[field.name] || ""}
                  onChange={(e) => updateField(field.name, e.target.value)}
                  disabled={isLoading}
                />
              )}

              {field.type === "select" && (
                <Select
                  value={formData[field.name] || ""}
                  onValueChange={(value) => updateField(field.name, value)}
                  disabled={isLoading}
                >
                  <SelectTrigger>
                    <SelectValue placeholder={`Selecciona ${field.label.toLowerCase()}`} />
                  </SelectTrigger>
                  <SelectContent>
                    {field.options?.map((option) => (
                      <SelectItem key={option} value={option}>
                        {option}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}

              {field.type === "multiselect" && (
                <div className="flex flex-wrap gap-2">
                  {field.options?.map((option) => {
                    const selected = (formData[field.name] || "")
                      .split(",")
                      .filter(Boolean)
                      .includes(option)

                    return (
                      <button
                        key={option}
                        type="button"
                        onClick={() => {
                          const current = (formData[field.name] || "")
                            .split(",")
                            .filter(Boolean)
                          const newValue = selected
                            ? current.filter((v) => v !== option)
                            : [...current, option]
                          updateField(field.name, newValue.join(","))
                        }}
                        className={`rounded-full px-3 py-1 text-sm transition-colors ${
                          selected
                            ? "bg-primary text-primary-foreground"
                            : "bg-muted hover:bg-accent"
                        }`}
                        disabled={isLoading}
                      >
                        {option}
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          ))}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isLoading}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={isLoading}>
              {isLoading && <IconLoader2 className="mr-2 size-4 animate-spin" />}
              Crear Página
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

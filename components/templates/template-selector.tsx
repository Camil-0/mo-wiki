"use client"

import { useQuery } from "convex/react"
import { api } from "@/convex/_generated/api"
import { Id } from "@/convex/_generated/dataModel"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Card, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"

interface TemplateSelectorProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  workspaceId: Id<"workspaces">
  onSelectTemplate: (templateId: Id<"templates">) => void
  onSelectBlank: () => void
}

export function TemplateSelector({
  open,
  onOpenChange,
  workspaceId,
  onSelectTemplate,
  onSelectBlank,
}: TemplateSelectorProps) {
  const templates = useQuery(api.templates.list, { workspaceId })

  // Group templates by category
  const templatesByCategory = templates?.reduce(
    (acc, template) => {
      const category = template.category
      if (!acc[category]) {
        acc[category] = []
      }
      acc[category].push(template)
      return acc
    },
    {} as Record<string, typeof templates>
  )

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Crear nueva página</DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          {/* Blank page option */}
          <div>
            <h3 className="mb-3 text-sm font-medium text-muted-foreground">
              Empezar desde cero
            </h3>
            <Card
              className="cursor-pointer transition-colors hover:border-primary/50 hover:bg-accent/50"
              onClick={() => {
                onSelectBlank()
                onOpenChange(false)
              }}
            >
              <CardHeader className="pb-3">
                <div className="flex items-center gap-3">
                  <span className="text-2xl">📄</span>
                  <div>
                    <CardTitle className="text-base">Página en blanco</CardTitle>
                    <CardDescription className="text-xs">
                      Comienza con una página vacía
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>
            </Card>
          </div>

          {/* Templates by category */}
          {templates === undefined ? (
            <div className="space-y-4">
              <Skeleton className="h-4 w-24" />
              <div className="grid gap-3 sm:grid-cols-2">
                <Skeleton className="h-20" />
                <Skeleton className="h-20" />
              </div>
            </div>
          ) : templatesByCategory && Object.keys(templatesByCategory).length > 0 ? (
            Object.entries(templatesByCategory).map(([category, categoryTemplates]) => (
              <div key={category}>
                <h3 className="mb-3 text-sm font-medium text-muted-foreground">
                  {category}
                </h3>
                <div className="grid gap-3 sm:grid-cols-2">
                  {categoryTemplates?.map((template) => (
                    <Card
                      key={template._id}
                      className="cursor-pointer transition-colors hover:border-primary/50 hover:bg-accent/50"
                      onClick={() => {
                        onSelectTemplate(template._id)
                        onOpenChange(false)
                      }}
                    >
                      <CardHeader className="pb-3">
                        <div className="flex items-center gap-3">
                          <span className="text-2xl">{template.icon}</span>
                          <div>
                            <CardTitle className="text-base">
                              {template.name}
                            </CardTitle>
                            <CardDescription className="text-xs">
                              {template.description}
                            </CardDescription>
                          </div>
                        </div>
                      </CardHeader>
                    </Card>
                  ))}
                </div>
              </div>
            ))
          ) : (
            <p className="text-center text-sm text-muted-foreground">
              No hay templates disponibles
            </p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}

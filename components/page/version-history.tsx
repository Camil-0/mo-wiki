"use client"

import { useQuery, useMutation } from "convex/react"
import { api } from "@/convex/_generated/api"
import { Id } from "@/convex/_generated/dataModel"
import { useState } from "react"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { IconHistory, IconRestore, IconEye } from "@tabler/icons-react"
import { formatDistanceToNow } from "date-fns"
import { es } from "date-fns/locale"
import { toast } from "sonner"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { cn } from "@/lib/utils"

interface VersionHistoryProps {
  pageId: Id<"pages">
}

export function VersionHistory({ pageId }: VersionHistoryProps) {
  const versions = useQuery(api.pageVersions.getVersions, { pageId, limit: 20 })
  const restoreVersion = useMutation(api.pageVersions.restoreVersion)
  const [previewVersion, setPreviewVersion] = useState<{
    content: string
    title: string
    userName: string
    createdAt: number
  } | null>(null)
  const [isRestoring, setIsRestoring] = useState(false)

  const handleRestore = async (versionId: Id<"pageVersions">) => {
    setIsRestoring(true)
    try {
      await restoreVersion({ versionId })
      toast.success("Versión restaurada exitosamente")
    } catch (error) {
      toast.error("Error al restaurar: " + (error as Error).message)
    } finally {
      setIsRestoring(false)
    }
  }

  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2)
  }

  return (
    <>
      <Sheet>
        <SheetTrigger asChild>
          <Button variant="ghost" size="sm" className="gap-2">
            <IconHistory className="size-4" />
            <span className="hidden sm:inline">Historial</span>
          </Button>
        </SheetTrigger>
        <SheetContent className="w-[400px] sm:w-[540px]">
          <SheetHeader>
            <SheetTitle>Historial de versiones</SheetTitle>
          </SheetHeader>
          <ScrollArea className="mt-4 h-[calc(100vh-120px)]">
            {versions === undefined ? (
              <div className="flex items-center justify-center py-8">
                <div className="animate-pulse text-muted-foreground">
                  Cargando...
                </div>
              </div>
            ) : versions.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <IconHistory className="size-12 text-muted-foreground/50" />
                <p className="mt-4 text-sm text-muted-foreground">
                  No hay versiones guardadas aún.
                </p>
                <p className="text-xs text-muted-foreground">
                  Las versiones se guardan automáticamente cada 5 minutos.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {versions.map((version) => (
                  <div
                    key={version._id}
                    className="rounded-lg border bg-card p-4 transition-colors hover:bg-accent/50"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-center gap-3">
                        <Avatar className="size-8">
                          <AvatarImage src={version.userAvatar} />
                          <AvatarFallback className="text-xs">
                            {getInitials(version.userName)}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <p className="text-sm font-medium">
                            {version.userName}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {formatDistanceToNow(version.createdAt, {
                              addSuffix: true,
                              locale: es,
                            })}
                          </p>
                        </div>
                      </div>
                      <div className="flex gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-8"
                          onClick={() =>
                            setPreviewVersion({
                              content: version.content,
                              title: version.title,
                              userName: version.userName,
                              createdAt: version.createdAt,
                            })
                          }
                        >
                          <IconEye className="size-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-8"
                          onClick={() => handleRestore(version._id)}
                          disabled={isRestoring}
                        >
                          <IconRestore className="size-4" />
                        </Button>
                      </div>
                    </div>
                    <p className="mt-2 text-xs text-muted-foreground truncate">
                      Título: {version.title}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </ScrollArea>
        </SheetContent>
      </Sheet>

      <Dialog open={!!previewVersion} onOpenChange={() => setPreviewVersion(null)}>
        <DialogContent className="max-w-3xl max-h-[80vh]">
          <DialogHeader>
            <DialogTitle>
              Vista previa - {previewVersion?.title}
            </DialogTitle>
            <p className="text-sm text-muted-foreground">
              Por {previewVersion?.userName} -{" "}
              {previewVersion &&
                formatDistanceToNow(previewVersion.createdAt, {
                  addSuffix: true,
                  locale: es,
                })}
            </p>
          </DialogHeader>
          <ScrollArea className="mt-4 max-h-[60vh]">
            <div className="prose prose-sm prose-invert max-w-none">
              <ContentPreview content={previewVersion?.content || ""} />
            </div>
          </ScrollArea>
        </DialogContent>
      </Dialog>
    </>
  )
}

function ContentPreview({ content }: { content: string }) {
  // Try to parse as TipTap JSON and render as text
  try {
    if (content.startsWith("{") || content.startsWith("[")) {
      const json = JSON.parse(content)
      return <div className="whitespace-pre-wrap">{extractTextFromTiptap(json)}</div>
    }
  } catch {
    // Fallback to plain text
  }
  return <div className="whitespace-pre-wrap">{content}</div>
}

function extractTextFromTiptap(node: any): string {
  if (!node) return ""

  let text = ""

  if (node.type === "text" && node.text) {
    text += node.text
  }

  if (node.type === "paragraph") {
    text += "\n"
  }

  if (node.type === "heading") {
    text += "\n"
  }

  if (Array.isArray(node.content)) {
    for (const child of node.content) {
      text += extractTextFromTiptap(child)
    }
  }

  if (node.type === "paragraph" || node.type === "heading") {
    text += "\n"
  }

  return text
}

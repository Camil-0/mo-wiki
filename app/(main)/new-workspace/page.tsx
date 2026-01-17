"use client"

import { useState } from "react"
import { useMutation } from "convex/react"
import { api } from "@/convex/_generated/api"
import { useRouter } from "next/navigation"
import { IconLoader2 } from "@tabler/icons-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from "@/components/ui/card"
import { toast } from "sonner"
import { PageContainer, BackButton, IconPicker } from "@/components/shared"

export default function NewWorkspacePage() {
  const router = useRouter()
  const createWorkspace = useMutation(api.workspaces.create)

  const [name, setName] = useState("")
  const [icon, setIcon] = useState("📁")
  const [isLoading, setIsLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!name.trim()) {
      toast.error("El nombre es requerido")
      return
    }

    setIsLoading(true)

    try {
      const result = await createWorkspace({ name: name.trim(), icon })
      toast.success("Workspace creado")
      router.push(`/${result.slug}`)
    } catch (error) {
      console.error(error)
      toast.error("Error al crear workspace")
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <PageContainer size="md">
      <BackButton href="/" />

      <Card>
        <CardHeader className="space-y-1 px-4 pt-4 sm:px-6 sm:pt-6">
          <CardTitle className="text-xl sm:text-2xl">Crear Workspace</CardTitle>
          <CardDescription className="text-sm">
            Un workspace es un espacio de trabajo compartido para tu equipo
          </CardDescription>
        </CardHeader>
        <form onSubmit={handleSubmit}>
          <CardContent className="space-y-4 px-4 sm:space-y-6 sm:px-6">
            <div className="space-y-2">
              <Label>Icono</Label>
              <IconPicker
                value={icon}
                onChange={setIcon}
                disabled={isLoading}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="name">Nombre del workspace</Label>
              <Input
                id="name"
                placeholder="Mi Empresa"
                value={name}
                onChange={(e) => setName(e.target.value)}
                disabled={isLoading}
                autoFocus
              />
            </div>
          </CardContent>
          <CardFooter className="px-4 pb-4 sm:px-6 sm:pb-6">
            <Button type="submit" className="w-full" disabled={isLoading}>
              {isLoading && <IconLoader2 className="mr-2 size-4 animate-spin" />}
              Crear Workspace
            </Button>
          </CardFooter>
        </form>
      </Card>
    </PageContainer>
  )
}

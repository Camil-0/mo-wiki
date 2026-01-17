"use client"

import { useState, useEffect } from "react"
import { useUser } from "@clerk/nextjs"
import { useMutation, useQuery } from "convex/react"
import { api } from "@/convex/_generated/api"
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { toast } from "sonner"

export function OnboardingModal() {
    const { user, isLoaded } = useUser()
    const [isOpen, setIsOpen] = useState(false)
    const [name, setName] = useState("")
    const [isSubmitting, setIsSubmitting] = useState(false)

    const storeUser = useMutation(api.users.store)

    useEffect(() => {
        if (isLoaded && user) {
            const hasName = user.fullName || user.username
            if (!hasName) {
                setIsOpen(true)
            }
        }
    }, [isLoaded, user])

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!name.trim()) return

        setIsSubmitting(true)
        try {
            // Update in Convex
            await storeUser({
                email: user?.primaryEmailAddress?.emailAddress ?? "",
                name: name.trim(),
                avatar: user?.imageUrl,
            })

            // Attempt to update Clerk profile as well so it persists in the session
            await user?.update({
                firstName: name.split(" ")[0],
                lastName: name.split(" ").slice(1).join(" "),
            })

            toast.success("¡Nombre guardado!")
            setIsOpen(false)
        } catch (error) {
            toast.error("Error al guardar el nombre")
        } finally {
            setIsSubmitting(false)
        }
    }

    return (
        <Dialog open={isOpen} onOpenChange={() => { }}>
            <DialogContent className="sm:max-w-[425px]">
                <DialogHeader>
                    <DialogTitle>🎉 ¡Bienvenido a CoinEstate Wiki!</DialogTitle>
                    <DialogDescription>
                        Para que tus colegas te reconozcan, por favor dinos cómo te llamas.
                    </DialogDescription>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="space-y-4 py-4">
                    <div className="space-y-2">
                        <Input
                            placeholder="Tu nombre completo o usuario"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            autoFocus
                            required
                            minLength={3}
                        />
                    </div>
                    <Button type="submit" className="w-full" disabled={isSubmitting}>
                        {isSubmitting ? "Guardando..." : "Continuar"}
                    </Button>
                </form>
            </DialogContent>
        </Dialog>
    )
}

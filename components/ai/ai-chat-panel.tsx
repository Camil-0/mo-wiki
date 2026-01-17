"use client"

import { useChat } from "@ai-sdk/react"
import { DefaultChatTransport } from "ai"
import { useRef, useEffect, useState, useMemo } from "react"
import { Id } from "@/convex/_generated/dataModel"
import {
  IconSend,
  IconLoader2,
  IconSparkles,
  IconTrash,
  IconAlertCircle,
} from "@tabler/icons-react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { MessageList } from "./message-list"

interface AIChatPanelProps {
  workspaceId: Id<"workspaces">
  pageContext?: {
    title: string
    content: string
  }
}

export function AIChatPanel({ workspaceId, pageContext }: AIChatPanelProps) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const [error, setError] = useState<string | null>(null)
  const [localInput, setLocalInput] = useState("")

  // Create transport with workspaceId in body
  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: "/api/ai-chat",
        body: { workspaceId },
      }),
    [workspaceId]
  )

  const { messages, status, setMessages, sendMessage } = useChat({
    transport,
    onError: (err) => {
      console.error("Chat error:", err)
      setError(err.message || "Error al conectar con el asistente")
    },
  })

  const isLoading = status === "streaming" || status === "submitted"

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages])

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!localInput.trim() || isLoading) return

    setError(null)
    const messageContent = localInput.trim()
    setLocalInput("")

    try {
      await sendMessage({
        role: "user",
        parts: [{ type: "text", text: messageContent }],
      })
    } catch (err) {
      console.error("Error sending message:", err)

      // Extract detailed error information
      let errorMessage = "Error al enviar el mensaje"

      if (err && typeof err === 'object') {
        const error = err as any

        // Check for specific error types
        if (error.message?.includes('rate limit') || error.message?.includes('429')) {
          errorMessage = "⚠️ Límite de solicitudes alcanzado. El modelo gratuito está temporalmente limitado. Por favor espera unos minutos o configura tu propia API key."
        } else if (error.message?.includes('Provider returned error')) {
          errorMessage = `❌ Error del proveedor de IA: ${error.message}`
        } else if (error.statusCode) {
          errorMessage = `❌ Error HTTP ${error.statusCode}: ${error.message || 'Error desconocido'}`
        } else if (error.message) {
          errorMessage = `❌ ${error.message}`
        }

        // Log detailed error for debugging
        console.error('Detailed AI Error:', {
          message: error.message,
          statusCode: error.statusCode,
          cause: error.cause,
          responseBody: error.responseBody,
        })
      }

      setError(errorMessage)
      setLocalInput(messageContent)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault()
      handleFormSubmit(e)
    }
  }

  const handleClear = () => {
    setMessages([])
    setError(null)
  }

  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <div className="flex shrink-0 items-center justify-between border-b px-3 py-2.5 sm:px-4 sm:py-3">
        <div className="flex items-center gap-2">
          <IconSparkles className="size-4 text-primary sm:size-5" />
          <h3 className="text-sm font-medium sm:text-base">AI Assistant</h3>
        </div>
        {messages.length > 0 && (
          <Button
            variant="ghost"
            size="icon"
            className="size-7 sm:size-8"
            onClick={handleClear}
            title="Limpiar chat"
          >
            <IconTrash className="size-3.5 sm:size-4" />
          </Button>
        )}
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-hidden">
        <MessageList messages={messages} />
        {isLoading && (
          <div className="flex justify-start px-4 py-2">
            <div className="flex items-center gap-1.5 rounded-lg bg-muted px-2.5 py-2 text-xs sm:gap-2 sm:px-3 sm:text-sm text-muted-foreground italic animate-pulse">
              <IconLoader2 className="size-3.5 animate-spin sm:size-4" />
              <span>Pensando...</span>
            </div>
          </div>
        )}
        {error && (
          <div className="flex justify-start px-4 py-2">
            <div className="flex items-center gap-1.5 rounded-lg bg-destructive/10 px-2.5 py-2 text-xs sm:gap-2 sm:px-3 sm:text-sm text-destructive">
              <IconAlertCircle className="size-3.5 sm:size-4" />
              <span>{error}</span>
              <Button
                variant="ghost"
                size="sm"
                className="h-auto px-1 py-0 text-xs underline"
                onClick={() => setError(null)}
              >
                Cerrar
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Input */}
      <div className="shrink-0 border-t p-3 sm:p-4">
        <form onSubmit={handleFormSubmit} className="flex gap-2">
          <Textarea
            value={localInput}
            onChange={(e) => setLocalInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Pregunta sobre la wiki..."
            className="min-h-[50px] resize-none text-sm sm:min-h-[60px]"
            disabled={isLoading}
          />
          <Button
            type="submit"
            size="icon"
            disabled={isLoading || !localInput.trim()}
            className="size-9 shrink-0 sm:size-10"
          >
            {isLoading ? (
              <IconLoader2 className="size-4 animate-spin" />
            ) : (
              <IconSend className="size-4" />
            )}
          </Button>
        </form>
      </div>
    </div>
  )
}

"use client"

import { cn } from "@/lib/utils"
import { IconUser, IconRobot } from "@tabler/icons-react"
import { ScrollArea } from "@/components/ui/scroll-area"
import { useEffect, useRef } from "react"
import type { UIMessage } from "ai"

interface MessageListProps {
    messages: UIMessage[]
}

// Extract text content from AI SDK v6 message format
function getMessageContent(message: UIMessage): string {
    // AI SDK v6 uses parts array
    if (message.parts && Array.isArray(message.parts)) {
        return message.parts
            .filter((part): part is { type: "text"; text: string } => part.type === "text")
            .map((part) => part.text)
            .join("")
    }
    // Fallback for content string
    if (typeof message.content === "string") {
        return message.content
    }
    return ""
}

export function MessageList({ messages }: MessageListProps) {
    const scrollRef = useRef<HTMLDivElement>(null)

    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollTo({
                top: scrollRef.current.scrollHeight,
                behavior: "smooth",
            })
        }
    }, [messages])

    if (messages.length === 0) {
        return (
            <div className="flex h-full flex-col items-center justify-center p-8 text-center text-muted-foreground">
                <IconRobot className="mb-4 size-10 opacity-20" />
                <p className="text-sm">Pregúntame cualquier cosa sobre este workspace...</p>
            </div>
        )
    }

    return (
        <ScrollArea ref={scrollRef} className="h-full px-4 py-4">
            <div className="space-y-6">
                {messages
                    .filter((msg) => msg.role !== "system")
                    .map((message) => {
                        const content = getMessageContent(message)
                        if (!content) return null

                        return (
                            <div
                                key={message.id}
                                className={cn(
                                    "flex gap-3 text-sm",
                                    message.role === "user" ? "flex-row-reverse" : "flex-row"
                                )}
                            >
                                <div
                                    className={cn(
                                        "flex size-8 shrink-0 items-center justify-center rounded-full border",
                                        message.role === "user" ? "bg-primary text-primary-foreground" : "bg-muted"
                                    )}
                                >
                                    {message.role === "user" ? (
                                        <IconUser className="size-4" />
                                    ) : (
                                        <IconRobot className="size-4" />
                                    )}
                                </div>
                                <div
                                    className={cn(
                                        "max-w-[80%] rounded-2xl px-4 py-2.5 shadow-sm",
                                        message.role === "user"
                                            ? "bg-primary/10 text-foreground"
                                            : "bg-muted/50 text-foreground"
                                    )}
                                >
                                    <div className="prose prose-sm prose-invert leading-relaxed whitespace-pre-wrap">
                                        {content}
                                    </div>
                                </div>
                            </div>
                        )
                    })}
            </div>
        </ScrollArea>
    )
}

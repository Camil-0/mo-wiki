"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"

interface SimpleEmojiPickerProps {
    onSelect: (emoji: string) => void
}

const EMOJI_CATEGORIES = {
    "Smileys": ["😀", "😃", "😄", "😁", "😆", "😅", "🤣", "😂", "🙂", "🙃", "😉", "😊", "😇", "🥰", "😍", "🤩", "😘", "😗", "😚", "😙", "🥲"],
    "Gestures": ["👋", "🤚", "🖐", "✋", "🖖", "👌", "🤌", "🤏", "✌️", "🤞", "🤟", "🤘", "🤙", "👈", "👉", "👆", "🖕", "👇", "☝️", "👍", "👎"],
    "Objects": ["📁", "📂", "🗂", "📅", "📆", "🗒", "🗓", "📇", "📈", "📉", "📊", "📋", "📌", "📍", "📎", "🖇", "📏", "📐", "✂️", "🗃", "🗄"],
    "Symbols": ["❤️", "🧡", "💛", "💚", "💙", "💜", "🖤", "🤍", "🤎", "💔", "❣️", "💕", "💞", "💓", "💗", "💖", "💘", "💝", "⭐", "🌟", "✨"],
    "Nature": ["🌱", "🌿", "☘️", "🍀", "🍃", "🍂", "🍁", "🌾", "🌺", "🌻", "🌼", "🌷", "🌹", "🥀", "🌸", "💐", "🏵", "🌲", "🌳", "🌴", "🌵"],
    "Food": ["🍎", "🍏", "🍊", "🍋", "🍌", "🍉", "🍇", "🍓", "🍈", "🍒", "🍑", "🥭", "🍍", "🥥", "🥝", "🍅", "🍆", "🥑", "🥦", "🥬", "🥒"],
    "Activities": ["⚽", "🏀", "🏈", "⚾", "🥎", "🎾", "🏐", "🏉", "🥏", "🎱", "🪀", "🏓", "🏸", "🏒", "🏑", "🥍", "🏏", "🪃", "🥅", "⛳", "🪁"],
    "Travel": ["🚗", "🚕", "🚙", "🚌", "🚎", "🏎", "🚓", "🚑", "🚒", "🚐", "🛻", "🚚", "🚛", "🚜", "🦯", "🦽", "🦼", "🛴", "🚲", "🛵", "🏍"],
}

export function SimpleEmojiPicker({ onSelect }: SimpleEmojiPickerProps) {
    const [search, setSearch] = useState("")
    const [selectedCategory, setSelectedCategory] = useState<string>("Smileys")

    const allEmojis = Object.values(EMOJI_CATEGORIES).flat()
    const filteredEmojis = search
        ? allEmojis.filter(() => true) // Simple filter - could be enhanced
        : EMOJI_CATEGORIES[selectedCategory as keyof typeof EMOJI_CATEGORIES] || []

    return (
        <div className="w-80 bg-background border rounded-lg shadow-lg">
            <div className="p-3 border-b">
                <Input
                    placeholder="Search emoji..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="h-8"
                />
            </div>

            {!search && (
                <div className="flex gap-1 p-2 border-b overflow-x-auto">
                    {Object.keys(EMOJI_CATEGORIES).map((category) => (
                        <Button
                            key={category}
                            variant={selectedCategory === category ? "default" : "ghost"}
                            size="sm"
                            onClick={() => setSelectedCategory(category)}
                            className="text-xs shrink-0"
                        >
                            {category}
                        </Button>
                    ))}
                </div>
            )}

            <ScrollArea className="h-64">
                <div className="grid grid-cols-8 gap-1 p-2">
                    {(search ? allEmojis : filteredEmojis).map((emoji, index) => (
                        <button
                            key={`${emoji}-${index}`}
                            onClick={() => onSelect(emoji)}
                            className="text-2xl hover:bg-accent rounded p-1 transition-colors"
                            type="button"
                        >
                            {emoji}
                        </button>
                    ))}
                </div>
            </ScrollArea>
        </div>
    )
}

"use client"

import { Editor } from "@tiptap/react"
import {
  IconBold,
  IconItalic,
  IconStrikethrough,
  IconCode,
  IconH1,
  IconH2,
  IconH3,
  IconList,
  IconListNumbers,
  IconQuote,
  IconSeparator,
  IconArrowBackUp,
  IconArrowForwardUp,
} from "@tabler/icons-react"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { cn } from "@/lib/utils"

interface ToolbarProps {
  editor: Editor | null
}

export function Toolbar({ editor }: ToolbarProps) {
  if (!editor) return null

  const tools = [
    {
      icon: IconBold,
      action: () => editor.chain().focus().toggleBold().run(),
      isActive: editor.isActive("bold"),
      title: "Negrita",
    },
    {
      icon: IconItalic,
      action: () => editor.chain().focus().toggleItalic().run(),
      isActive: editor.isActive("italic"),
      title: "Cursiva",
    },
    {
      icon: IconStrikethrough,
      action: () => editor.chain().focus().toggleStrike().run(),
      isActive: editor.isActive("strike"),
      title: "Tachado",
    },
    {
      icon: IconCode,
      action: () => editor.chain().focus().toggleCode().run(),
      isActive: editor.isActive("code"),
      title: "Código inline",
    },
    "separator",
    {
      icon: IconH1,
      action: () => editor.chain().focus().toggleHeading({ level: 1 }).run(),
      isActive: editor.isActive("heading", { level: 1 }),
      title: "Título 1",
    },
    {
      icon: IconH2,
      action: () => editor.chain().focus().toggleHeading({ level: 2 }).run(),
      isActive: editor.isActive("heading", { level: 2 }),
      title: "Título 2",
    },
    {
      icon: IconH3,
      action: () => editor.chain().focus().toggleHeading({ level: 3 }).run(),
      isActive: editor.isActive("heading", { level: 3 }),
      title: "Título 3",
    },
    "separator",
    {
      icon: IconList,
      action: () => editor.chain().focus().toggleBulletList().run(),
      isActive: editor.isActive("bulletList"),
      title: "Lista",
    },
    {
      icon: IconListNumbers,
      action: () => editor.chain().focus().toggleOrderedList().run(),
      isActive: editor.isActive("orderedList"),
      title: "Lista numerada",
    },
    {
      icon: IconQuote,
      action: () => editor.chain().focus().toggleBlockquote().run(),
      isActive: editor.isActive("blockquote"),
      title: "Cita",
    },
    {
      icon: IconSeparator,
      action: () => editor.chain().focus().setHorizontalRule().run(),
      isActive: false,
      title: "Línea horizontal",
    },
    "separator",
    {
      icon: IconArrowBackUp,
      action: () => editor.chain().focus().undo().run(),
      isActive: false,
      disabled: !editor.can().undo(),
      title: "Deshacer",
    },
    {
      icon: IconArrowForwardUp,
      action: () => editor.chain().focus().redo().run(),
      isActive: false,
      disabled: !editor.can().redo(),
      title: "Rehacer",
    },
  ] as const

  return (
    <div className="flex items-center gap-1 rounded-lg border bg-card p-1">
      {tools.map((tool, index) => {
        if (tool === "separator") {
          return <Separator key={index} orientation="vertical" className="mx-1 h-6" />
        }

        const Icon = tool.icon
        return (
          <Button
            key={index}
            variant="ghost"
            size="icon"
            className={cn(
              "size-8",
              tool.isActive && "bg-accent text-accent-foreground"
            )}
            onClick={tool.action}
            disabled={"disabled" in tool ? tool.disabled : false}
            title={tool.title}
          >
            <Icon className="size-4" />
          </Button>
        )
      })}
    </div>
  )
}

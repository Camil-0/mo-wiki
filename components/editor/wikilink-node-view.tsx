"use client"

import { NodeViewWrapper, NodeViewContent } from "@tiptap/react"
import type { NodeViewProps } from "@tiptap/react"
import React, { useState, useEffect } from "react"

export const WikiLinkNodeView = React.memo(function WikiLinkNodeView({ node, editor, getPos }: NodeViewProps) {
  const [isInside, setIsInside] = useState(false)

  useEffect(() => {
    const updateSelection = () => {
      const { from, to } = editor.state.selection
      const pos = getPos()

      if (typeof pos !== "number") {
        setIsInside(false)
        return
      }

      // Check if selection is within the boundaries of this node
      const inside = from >= pos && to <= pos + node.nodeSize
      setIsInside(inside)
    }

    editor.on("selectionUpdate", updateSelection)
    updateSelection()

    return () => {
      editor.off("selectionUpdate", updateSelection)
    }
  }, [editor, getPos, node.nodeSize])

  const handleClick = (e: React.MouseEvent) => {
    const text = node.textContent
    const title = node.attrs.title || text

    if (title && editor.extensionManager.extensions.find(e => e.name === 'wikiLink')?.options.onWikiLinkClick) {
      editor.extensionManager.extensions.find(e => e.name === 'wikiLink')?.options.onWikiLinkClick(title)
    }
  }

  return (
    <NodeViewWrapper
      as={"span" as any}
      className="wiki-link inline-flex items-baseline text-orange-500 underline decoration-orange-500/50 underline-offset-4 cursor-pointer hover:text-orange-400 transition-colors"
      data-type="wiki-link"
      data-title={node.attrs.title}
      onClick={handleClick}
    >
      <span className={`text-orange-500/30 select-none font-mono whitespace-pre transition-all duration-200 ${isInside ? "opacity-100 mr-0.5" : "opacity-0 invisible w-0 h-0 overflow-hidden"
        }`}>
        [[
      </span>
      <NodeViewContent
        as={"span" as any}
        className="outline-none inline min-w-[1px]"
      />
      <span className={`text-orange-500/30 select-none font-mono whitespace-pre transition-all duration-200 ${isInside ? "opacity-100 ml-0.5" : "opacity-0 invisible w-0 h-0 overflow-hidden"
        }`}>
        ]]
      </span>
    </NodeViewWrapper>
  )
})

WikiLinkNodeView.displayName = "WikiLinkNodeView"

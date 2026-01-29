import { Node, mergeAttributes, InputRule } from "@tiptap/core"
import { ReactNodeViewRenderer } from "@tiptap/react"
import { Plugin, PluginKey, TextSelection } from "@tiptap/pm/state"
import { WikiLinkNodeView } from "./wikilink-node-view"

export interface WikiLinkOptions {
  HTMLAttributes: Record<string, unknown>
  onWikiLinkClick?: (title: string) => void
  onSuggestionStart?: (query: string, position: { top: number; left: number }) => void
  onSuggestionUpdate?: (query: string) => void
  onSuggestionEnd?: () => void
}

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    wikiLink: {
      setWikiLink: (title: string) => ReturnType
      insertWikiLink: (title: string) => ReturnType
    }
  }
}

// Regex to match [[title]] and capture the title.
const WIKILINK_INPUT_REGEX = /\[\[([^\]]+)\]\]$/

export const WikiLink = Node.create<WikiLinkOptions>({
  name: "wikiLink",

  group: "inline",
  inline: true,
  content: "text*",
  atom: false,
  selectable: true,
  draggable: false,

  addOptions() {
    return {
      HTMLAttributes: {},
      onWikiLinkClick: undefined,
      onSuggestionStart: undefined,
      onSuggestionUpdate: undefined,
      onSuggestionEnd: undefined,
    }
  },

  addAttributes() {
    return {
      title: {
        default: null,
        parseHTML: (element) => element.getAttribute("data-title"),
        renderHTML: (attributes) => ({
          "data-title": attributes.title,
        }),
      },
    }
  },

  parseHTML() {
    return [
      {
        tag: 'span[data-type="wiki-link"]',
      },
    ]
  },

  renderHTML({ node, HTMLAttributes }) {
    return [
      "span",
      mergeAttributes(
        {
          "data-type": "wiki-link",
          class: "wiki-link text-orange-500 underline decoration-orange-500/50 underline-offset-4",
        },
        this.options.HTMLAttributes,
        HTMLAttributes
      ),
      0,
    ]
  },

  addNodeView() {
    return ReactNodeViewRenderer(WikiLinkNodeView)
  },

  addCommands() {
    return {
      setWikiLink:
        (title: string) =>
          ({ commands }) => {
            return commands.insertContent({
              type: this.name,
              attrs: { title },
              content: [{ type: "text", text: title }],
            })
          },
      insertWikiLink:
        (title: string) =>
          ({ state, dispatch }) => {
            if (!dispatch) return false

            const { selection } = state
            const { from } = selection

            // Find [[ before cursor
            const textBefore = state.doc.textBetween(Math.max(0, from - 50), from)
            const match = textBefore.match(/\[\[([^\]]*)$/)

            if (match) {
              const matchStart = from - match[0].length
              const tr = state.tr

              // Delete the [[ and any typed text
              tr.delete(matchStart, from)

              // Insert the wikiLink node + a trailing space so the cursor escapes the node
              const wikiNode = state.schema.nodes.wikiLink.create(
                { title },
                state.schema.text(title)
              )
              const spaceText = state.schema.text(" ")

              tr.insert(matchStart, wikiNode)
              tr.insert(matchStart + wikiNode.nodeSize, spaceText)

              // Place cursor right after the space (guaranteed to be outside the wikiLink)
              const posAfterSpace = matchStart + wikiNode.nodeSize + spaceText.nodeSize
              tr.setSelection(TextSelection.create(tr.doc, posAfterSpace))

              dispatch(tr)
              return true
            }

            return false
          },
    }
  },

  addInputRules() {
    return [
      new InputRule({
        find: WIKILINK_INPUT_REGEX,
        handler: ({ range, match, commands }) => {
          const title = match[1]?.trim()
          if (!title) return

          // Insert wikiLink node followed by a space so cursor escapes
          commands.insertContentAt(range, [
            {
              type: this.name,
              attrs: { title },
              content: [{ type: "text", text: title }],
            },
            {
              type: "text",
              text: " ",
            },
          ])
        },
      }),
    ]
  },

  addProseMirrorPlugins() {
    const options = this.options

    return [
      new Plugin({
        key: new PluginKey("wikiLinkSuggestion"),
        state: {
          init() {
            return { active: false, query: "" }
          },
          apply(tr, value) {
            // Only process if document changed or selection changed
            if (!tr.docChanged && !tr.selectionSet) {
              return value
            }

            const { selection } = tr
            const { $from } = selection

            // If there's a selection range (not just cursor), close suggestions
            if (!selection.empty) {
              if (value.active && options.onSuggestionEnd) {
                options.onSuggestionEnd()
              }
              return { active: false, query: "" }
            }

            // Look for [[ pattern before cursor
            const textBefore = tr.doc.textBetween(Math.max(0, $from.pos - 50), $from.pos)
            const match = textBefore.match(/\[\[([^\]]*)$/)

            if (match) {
              const query = match[1]

              if (!value.active && options.onSuggestionStart) {
                options.onSuggestionStart(query, { top: 0, left: 0 })
                return { active: true, query }
              } else if (value.active && options.onSuggestionUpdate) {
                // Always update, even if query is the same (for position updates)
                options.onSuggestionUpdate(query)
                return { active: true, query }
              }

              return { active: true, query }
            } else if (value.active) {
              if (options.onSuggestionEnd) {
                options.onSuggestionEnd()
              }
              return { active: false, query: "" }
            }

            return value
          },
        },
      }),
    ]
  },
})

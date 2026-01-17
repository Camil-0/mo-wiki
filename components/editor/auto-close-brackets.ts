import { Extension } from '@tiptap/core'
import { Plugin, PluginKey, TextSelection } from '@tiptap/pm/state'

/**
 * Extension to automatically close brackets, quotes, etc.
 * Supported pairs: (), [], {}, "", ''
 */
export const AutoCloseBrackets = Extension.create({
    name: 'autoCloseBrackets',

    addProseMirrorPlugins() {
        return [
            new Plugin({
                key: new PluginKey('autoCloseBrackets'),
                props: {
                    handleKeyDown: (view, event) => {
                        const { selection, tr } = view.state
                        const { empty, from, to } = selection

                        const pairs: Record<string, string> = {
                            '(': ')',
                            '{': '}',
                            '"': '"',
                            "'": "'",
                        }

                        const char = event.key
                        const closeChar = pairs[char]

                        if (closeChar) {
                            // Case 1: Text is selected -> Wrap it
                            if (!empty) {
                                const text = view.state.doc.textBetween(from, to)
                                view.dispatch(
                                    tr.replaceWith(from, to, view.state.schema.text(char + text + closeChar))
                                        .setSelection(TextSelection.create(tr.doc, from + 1, to + 1))
                                )
                                return true
                            }

                            // Case 2: No selection -> Insert pair and move cursor
                            view.dispatch(
                                tr.insertText(char + closeChar)
                                    .setSelection(TextSelection.create(tr.doc, from + 1))
                            )
                            return true
                        }

                        // Handle backspace when between empty pairs
                        if (event.key === 'Backspace' && empty) {
                            const before = view.state.doc.textBetween(from - 1, from)
                            const after = view.state.doc.textBetween(from, from + 1)

                            if (pairs[before] === after) {
                                view.dispatch(tr.delete(from - 1, from + 1))
                                return true
                            }
                        }

                        // Skip closing char if already present right after cursor
                        if (Object.values(pairs).includes(char) && empty) {
                            const after = view.state.doc.textBetween(from, from + 1)
                            if (after === char) {
                                view.dispatch(tr.insertText(char, from, from + 1))
                                return true
                            }
                        }

                        return false
                    },
                },
            }),
        ]
    },
})

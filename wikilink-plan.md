# Plan: Refined WikiLink Creation and Interaction

## Objective
Implement a robust, "Immediate WikiLink" experience. Typing `[[` should instantly transform into an active, editable wikilink node (orange/underlined) without waiting for a closing bracket or space. Pressing `Enter` should cleanly exit the wikilink node.

## 1. Analysis of Current State & Issues
- **Extension Status**: `wikilink-extension.ts` currently contains an `ImmediateWikiLink` ProseMirror plugin, but user reports suggest it might be unreliable ("fickle").
- **Auto-Close Conflict**: `[` is correctly excluded from `auto-close-brackets.ts`, so that source of conflict is ruled out.
- **Node Configuration**: `wikiLink` node is inline with `text*` content. We need to ensure cursor placement upon creation is robust.
- **Enter Key**: The current `Enter` handler attempts to jump `after()` the node. We need to guarantee this places the cursor in a valid position for typing *normal* text immediately after.

## 2. Proposed Solution: The "Immediate" Plugin approach
We will refine the existing ProseMirror plugin approach to ensure 100% reliability.

### A. Refine `ImmediateWikiLink` Plugin (in `wikilink-extension.ts`)
- **Key Logic**: The plugin intercepts `[` keydown.
- **Trigger**: If the character strictly *before* the cursor is `[`, trigger.
- **Action**:
    1. `event.preventDefault()`
    2. Delete the preceding `[`
    3. Insert a `wikiLink` node.
    4. **Crucial**: Ensure the cursor is set *inside* the new node's text content content, so the user can keep typing.
- **Safety**: Verify no other input rules (like standard markdown link rules) are swallowing the input before our plugin sees it.

### B. Refine `Enter` Shortcut
- **Behavior**: If `editor.isActive('wikiLink')`:
    1. Calculate `endPos = $from.after()`.
    2. `setTextSelection(endPos)`.
    3. **Sanity Check**: If `endPos` is at the end of the doc or block, ensure we can still type. Tiptap usually handles this well for inline nodes.

### C. Refine `WikiLinkNodeView` (`wikilink-node-view.tsx`)
- **Visual Feedback**: The current implementation toggles `opacity` of `[[` and `]]`.
- **Interaction**: Ensure clicking the node works (it has `cursor-pointer`).
- **Editing**: Ensure the content content is fully editable.

## 3. Implementation Steps

1. **Review & Refine `wikilink-extension.ts`**:
    - validation of the correct cursor position logic in `handleKeyDown`.
    - Ensure logical flow: `InputRule` for full paste support vs `Plugin` for typing.
2. **Review `wikilink-node-view.tsx`**:
    - Verify `node.attrs.title` updates correct as user types? No, the title attribute might need to sync with text content if we want them to be the same, OR we treat the text content *as* the title.
    - **Decision**: The text content is the "label". The "title" attribute is the page reference. For now, let's treat the text content as the source of truth for the link target to simplify.
    - If `wikiLink` refers to a page, the text inside is the page name.
3. **Verify `Enter` Key Handling**:
    - Ensure it escapes the node.

## 4. Verification Checkpoints
- [ ] **Type `[`**: Displays `[`
- [ ] **Type `[` again**: Immediately morphs into an orange, underlined area "[[ ]]" with correct cursor placement.
- [ ] **Type "My Page"**: Text appears inside the node.
- [ ] **Press `Enter`**: Cursor jumps to the right, styling reverts to normal text.
- [ ] **Backspace**: Deleting the wiki content should handle gracefully (delete node if empty?).
- [ ] **Paste**: Pasting `[[Link]]` should also work (handled by InputRule).

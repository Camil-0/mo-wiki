# Real-time Collaboration Implementation Plan

Based on the investigation, we can implement real-time "Google Docs style" collaboration using **ProseMirror's native collaboration module** synced via Convex. This avoids the complexity of Yjs while leveraging the transactional power of Convex.

## Architecture

We will use the standard **Central Authority** pattern supported by `prosemirror-collab`.

### 1. Database Schema (`convex/schema.ts`)
We need a table to store the history of steps (edits) for each document.

```typescript
// convex/schema.ts

steps: defineTable({
  pageId: v.id("pages"),
  clientId: v.string(),     // Unique ID for the client session
  step: v.string(),         // JSON stringified ProseMirror Step
  version: v.number(),      // Serial version number (1, 2, 3...)
})
  .index("by_page_version", ["pageId", "version"])
```

### 2. Backend Logic (`convex/collab.ts`)

- **`getSteps(pageId, version)`**: Returns all steps after a given version. Used by long-polling or subscription.
- **`sendSteps(pageId, version, steps, clientId)`**:
  - Checks if `version` matches the server's current tip.
  - If yes, applies new steps (stores them) and increments version.
  - If no, returns the new steps stored on server so client can rebase.

### 3. Frontend Integration (`components/editor/collaborative-editor.tsx`)

We will create a custom hook `useConvexCollab` that:
1.  Initializes the editor with the latest document state from Convex.
2.  Registers the `prosemirror-collab` plugin.
3.  **Pull Loop**: Subscribes to `getSteps` (or creates a polling mechanism/subscription) to receive updates from other clients.
    - Dispatches `receiveTransaction` to the editor when new steps arrive.
4.  **Push Loop**: Listens for local changes.
    - Uses `sendableSteps(state)` to find new local steps.
    - Calls `sendSteps` mutation.
    - If mutation fails (version mismatch) or succeeds, updates the collab plugin state.

## Dependencies

We need ensuring `prosemirror-collab` is available. It is usually part of standard ProseMirror setups but we might need to install it if Tiptap doesn't export it directly (Tiptap wraps Yjs usually).
We might need to install `prosemirror-collab` directly.
However, since we are using Tiptap, we can use `Editor.use(Extension)` to inject the raw PM plugin.

## Phase 1: Locking (Fallback)
If full Step Sync proves too complex for the 'one-shot' nature, we revert to **Page Locking**:
- `lockedBy` field on Page.
- Editor disabled if locked by other.
- "Take Control" button.

*We will attempt the Full Collab first as it is the requested feature.*

# Project Review & Implementation Rundown

## 1. Realtime Collaborative Editor (Core Feature)

### Implemented Functions
*   **Realtime Typing**: Uses `tiptap` + `prosemirror-collab` connected to Convex.
*   **Incremental Sync**: Steps are stored as deltas in `collabSteps` table. Clients push steps via `sendSteps` mutation.
*   **Snapshot System**:
    *   `saveSnapshot` mutation persists the full document content periodically (debounced).
    *   `snapshotVersion` tracks the basis for the content.
*   **Connection Resilience**:
    *   **Version Mismatch Handling**: Implemented `inFlightVersion` locking in `useConvexCollab` to prevent concurrent step submissions (race conditions) during rapid typing.
    *   **Hybrid Initialization**: `tiptap-editor` dynamically chooses start version:
        *   **Modern**: Starts at `snapshotVersion` (replays pending steps).
        *   **Legacy**: Starts at `latestVersion` if content exists but no snapshot (backward compatibility).
        *   **New**: Starts at `0`.

### Logic Assessment
*   **Robustness**: The new collaboration logic is highly resilient. It solves the "Inconsistent open depths" crash by ensuring the editor never applies steps to a document that already has them.
*   **Performance**: Snapshots prevent the need to replay thousands of steps on load.
*   **Scalability**: Step pruning is the next logical step (deleting steps < snapshotVersion), but currently, the system effectively manages history.

---

## 2. Scrum Board System

### Implemented Functions
*   **Board Structure**: Flexible `Board` > `Stage` > `Card` hierarchy.
*   **Drag and Drop**:
    *   Powered by `@dnd-kit`.
    *   Supports moving cards between stages (`moveCard`).
    *   Supports reordering stages (`updateStageOrder`).
*   **Card Management**:
    *   Rich details: Title, Description, Priority, Due Date, Assignees, Tags.
    *   Subtasks with progress tracking.
    *   Notifications trigger upon user assignment.
*   **UI Features**:
    *   Filtering (Search, Tags).
    *   Sorting (Manual, Priority, Date).
    *   Custom color coding for stages and priorities.

### Logic Assessment
*   **Interaction**: The implementation of `dnd-kit` is solid.
*   **Ordering Limitation**: Currently, moving a card to a new stage appends it (`newOrder: 9999`) or relies on `reorderCards` for explicit sorting. True "insert at index" behavior during cross-stage drag might require refinement in `onDragEnd` to calculate exact indices.

---

## 3. Workspace & Page Management

### Implemented Functions
*   **Workspaces**:
    *   Slug-based routing (`slugify` with unique counters).
    *   Role-based access (Owner, Editor, Viewer).
    *   Email invitations.
*   **Pages**:
    *   Hierarchical tree structure.
    *   WikiLinks with auto-complete.
    *   Drag-and-drop page reordering (implied in sidebar components).

### Logic Assessment
*   **Security**: RLS (Row Level Security) is implemented via `ctx.auth.getUserIdentity()` checks in all mutations.
*   **Data Integrity**: Recursive deletion for stages (deleting cards/subtasks) is handled correctly to prevent orphaned data.

---

## 4. Notifications

### Implemented Functions
*   **Triggers**: Manually triggered in backend mutations (e.g., `updateCard` -> checks `newAssignees`).
*   **Management**: `markAsRead`, `markAllAsRead`, `getUnreadCount`.

### Logic Assessment
*   **Efficiency**: Simple and effective push-like system via polling (Convex `useQuery` makes this realtime naturally).

---

## Recommendations / Next Steps

1.  **Step Pruning**: Implement a scheduled job (Convex Cron) or a trigger in `saveSnapshot` to delete rows from `collabSteps` where `version <= snapshotVersion`. This keeps the database lean.
2.  **Scrum Reordering**: Refine `moveCard` logic in `onDragEnd` to support dropping a card *between* two other cards in a different column (currently defaults to end or requires specific index calculation).
3.  **Conflict Resolution**: While robust, the current editor just "retries" on version mismatch. For offline-heavy use cases, implementing client-side rebasing (adjusting local steps against incoming server steps) would be the "Gold Standard", though the current system is sufficient for online-first use.

# SCRUM/Kanban Board Implementation Plan

## Overview
Implement a visual Kanban/Scrum board system integrated with the existing wiki pages. Users can create "Scrum Board" type pages, manage tasks with drag-and-drop, assign team members, track subtasks with progress bars, and receive notifications when mentioned.

---

## 1. Database Schema (Convex)

### New Tables

```typescript
// SCRUM Boards - linked to a page in the workspace
scrumBoards: defineTable({
  workspaceId: v.id("workspaces"),
  pageId: v.id("pages"),           // The wiki page that contains this board
  name: v.string(),
  description: v.optional(v.string()),
  createdBy: v.string(),
  createdAt: v.number(),
  updatedAt: v.number(),
})
  .index("by_workspace", ["workspaceId"])
  .index("by_page", ["pageId"]),

// Board Stages (columns: To Do, In Progress, Done, etc.)
scrumStages: defineTable({
  boardId: v.id("scrumBoards"),
  name: v.string(),
  color: v.optional(v.string()),    // e.g., "#3b82f6"
  order: v.number(),                // For column ordering
  createdAt: v.number(),
})
  .index("by_board", ["boardId"])
  .index("by_board_order", ["boardId", "order"]),

// Task Cards
scrumCards: defineTable({
  boardId: v.id("scrumBoards"),
  stageId: v.id("scrumStages"),
  title: v.string(),
  description: v.optional(v.string()),
  order: v.number(),                // Order within the stage
  
  // Typed fields
  dueDate: v.optional(v.number()),  // Timestamp
  dueTime: v.optional(v.string()),  // "HH:mm" format
  priority: v.optional(v.union(v.literal("low"), v.literal("medium"), v.literal("high"), v.literal("urgent"))),
  
  // Assignees (user IDs)
  assignees: v.array(v.string()),
  
  // Tags (custom creatable tags)
  tags: v.array(v.string()),
  
  // Progress (calculated from subtasks but cached for performance)
  subtaskProgress: v.number(),      // 0-100 percentage
  
  createdBy: v.string(),
  createdAt: v.number(),
  updatedAt: v.number(),
})
  .index("by_board", ["boardId"])
  .index("by_stage", ["stageId"])
  .index("by_stage_order", ["stageId", "order"])
  .index("by_assignee", ["boardId"]),  // For filtering by assignee

// Subtasks
scrumSubtasks: defineTable({
  cardId: v.id("scrumCards"),
  title: v.string(),
  isCompleted: v.boolean(),
  order: v.number(),
  createdAt: v.number(),
})
  .index("by_card", ["cardId"])
  .index("by_card_order", ["cardId", "order"]),

// Board Tags (per-board custom tags with colors)
scrumTags: defineTable({
  boardId: v.id("scrumBoards"),
  name: v.string(),
  color: v.string(),                // Hex color
  createdAt: v.number(),
})
  .index("by_board", ["boardId"]),

// Notifications
notifications: defineTable({
  userId: v.string(),               // Recipient
  workspaceId: v.id("workspaces"),
  type: v.union(
    v.literal("mention"),           // Tagged in a card
    v.literal("assigned"),          // Assigned to a card
    v.literal("due_soon"),          // Card due soon
    v.literal("card_moved")         // Card moved to another stage
  ),
  title: v.string(),
  message: v.string(),
  
  // References
  cardId: v.optional(v.id("scrumCards")),
  boardId: v.optional(v.id("scrumBoards")),
  pageId: v.optional(v.id("pages")),
  
  // Sender info
  fromUserId: v.optional(v.string()),
  
  isRead: v.boolean(),
  createdAt: v.number(),
})
  .index("by_user", ["userId", "isRead"])
  .index("by_user_unread", ["userId", "isRead", "createdAt"]),
```

---

## 2. Component Architecture

```
components/
├── scrum/
│   ├── scrum-board.tsx           # Main board component
│   ├── scrum-stage.tsx           # Column component (droppable)
│   ├── scrum-card.tsx            # Card component (draggable)
│   ├── scrum-card-detail.tsx     # Card detail modal/sheet
│   ├── scrum-subtask-list.tsx    # Subtask list with checkboxes
│   ├── scrum-progress-bar.tsx    # Thin progress indicator
│   ├── scrum-add-card.tsx        # Quick add card form
│   ├── scrum-add-stage.tsx       # Add new stage button
│   ├── scrum-assignee-picker.tsx # User assignment dropdown
│   ├── scrum-tag-picker.tsx      # Tag picker with create option
│   ├── scrum-date-picker.tsx     # Date/time picker
│   └── scrum-filters.tsx         # Filter by assignee, tag, due date
├── notifications/
│   ├── notification-bell.tsx     # Bell icon with unread count
│   ├── notification-panel.tsx    # Dropdown panel with notifications
│   └── notification-item.tsx     # Individual notification row
```

---

## 3. Drag and Drop Library

**Recommendation: `@dnd-kit/core` with `@dnd-kit/sortable`**

Reasons:
- Modern, accessible, and actively maintained
- Supports keyboard navigation
- Works well with React 18/19
- Better performance than react-beautiful-dnd
- Supports multi-level drag (cards between columns)

Installation:
```bash
pnpm add @dnd-kit/core @dnd-kit/sortable @dnd-kit/utilities
```

---

## 4. File Structure for New Routes

```
app/
├── (main)/
│   ├── [workspaceSlug]/
│   │   ├── board/
│   │   │   └── [boardId]/
│   │   │       └── page.tsx      # Board view page
│   │   └── new-board/
│   │       └── page.tsx          # Create new board page
```

---

## 5. API Functions (Convex)

### convex/scrum.ts
```typescript
// Board operations
- createBoard(workspaceId, name, description)
- getBoard(boardId)
- getBoardByPage(pageId)
- updateBoard(boardId, updates)
- deleteBoard(boardId)

// Stage operations  
- createStage(boardId, name, color)
- updateStage(stageId, updates)
- deleteStage(stageId)
- reorderStages(boardId, stageIds[])

// Card operations
- createCard(stageId, title, description, assignees, tags, dueDate)
- updateCard(cardId, updates)
- deleteCard(cardId)
- moveCard(cardId, newStageId, newOrder)
- reorderCards(stageId, cardIds[])
- assignUserToCard(cardId, userId)
- removeUserFromCard(cardId, userId)

// Subtask operations
- createSubtask(cardId, title)
- updateSubtask(subtaskId, updates)
- toggleSubtask(subtaskId)
- deleteSubtask(subtaskId)
- reorderSubtasks(cardId, subtaskIds[])

// Tag operations
- createTag(boardId, name, color)
- updateTag(tagId, updates)
- deleteTag(tagId)
- addTagToCard(cardId, tagName)
- removeTagFromCard(cardId, tagName)
```

### convex/notifications.ts
```typescript
- createNotification(userId, type, title, message, references)
- getUnreadNotifications(userId)
- getAllNotifications(userId, limit)
- markAsRead(notificationId)
- markAllAsRead(userId)
- deleteNotification(notificationId)
```

---

## 6. UI/UX Design Specifications

### Board View
- Full-width Kanban layout with horizontal scrolling
- Stages as vertical columns with headers (name, card count, color indicator)
- Drag handle on stage header for reordering
- "+" button at end to add new stage
- Filter bar at top (by assignee, tag, due date)

### Card Design
```
┌──────────────────────────────────┐
│ ████████████░░░░ 70%             │  ← Progress bar (thin, colored)
├──────────────────────────────────┤
│ 🏷️ Tag1  🏷️ Tag2                 │  ← Tags with colors
│                                  │
│ **Card Title**                   │  ← Bold title
│ Brief description text...        │  ← Truncated description
│                                  │
│ 📅 Jan 20  ⏰ 14:00              │  ← Due date & time
│                                  │
│ 👤👤👤  ☑️ 2/3                    │  ← Assignee avatars, subtask count
└──────────────────────────────────┘
```

### Card Detail Modal
- Full title editing
- Rich text description (can use TipTap)
- Subtask list with drag reorder
- Assignee picker (search workspace members)
- Tag picker with color selection
- Date picker with time option
- Stage selector (move to different stage)
- Activity log / comments (future)

### Notification Bell
- Position: Next to user avatar in header
- Shows unread count badge (red circle)
- Click opens dropdown panel
- Notifications grouped by time (Today, Yesterday, Earlier)
- Click notification → navigates to board/card

---

## 7. Implementation Order

### Phase 1: Database & Basic Board (Day 1)
1. Add new tables to schema.ts
2. Create convex/scrum.ts with CRUD operations
3. Create basic ScrumBoard component with static data
4. Install dnd-kit

### Phase 2: Drag & Drop (Day 1-2)
1. Implement DndContext wrapper
2. Make cards draggable within column
3. Make cards draggable between columns
4. Make stages draggable for reordering
5. Persist order changes to Convex

### Phase 3: Card Details (Day 2)
1. Card detail modal with all fields
2. Subtask list with progress calculation
3. Tag picker with create functionality
4. Assignee picker from workspace members
5. Date/time picker

### Phase 4: Notifications (Day 2-3)
1. Add notifications table
2. Create notification bell component
3. Trigger notifications on:
   - User assigned to card
   - User mentioned in description
   - Card due date approaching
4. Mark as read functionality

### Phase 5: Integration & Polish (Day 3)
1. Create "New Scrum Board" option in sidebar
2. Board page route
3. Filtering and search
4. Responsive design
5. Keyboard shortcuts
6. Error handling & loading states

---

## 8. Dependencies to Add

```bash
pnpm add @dnd-kit/core @dnd-kit/sortable @dnd-kit/utilities
```

---

## 9. Files That Will Be Created

### Convex Functions
- `convex/scrum.ts` - All board/stage/card/subtask operations
- `convex/notifications.ts` - Notification CRUD

### Components
- `components/scrum/scrum-board.tsx`
- `components/scrum/scrum-stage.tsx`
- `components/scrum/scrum-card.tsx`
- `components/scrum/scrum-card-detail.tsx`
- `components/scrum/scrum-subtask-list.tsx`
- `components/scrum/scrum-progress-bar.tsx`
- `components/scrum/scrum-add-card.tsx`
- `components/scrum/scrum-add-stage.tsx`
- `components/scrum/scrum-assignee-picker.tsx`
- `components/scrum/scrum-tag-picker.tsx`
- `components/scrum/scrum-date-picker.tsx`
- `components/scrum/scrum-filters.tsx`
- `components/notifications/notification-bell.tsx`
- `components/notifications/notification-panel.tsx`
- `components/notifications/notification-item.tsx`

### Pages
- `app/(main)/[workspaceSlug]/board/[boardId]/page.tsx`
- `app/(main)/[workspaceSlug]/new-board/page.tsx`

### Schema Updates
- `convex/schema.ts` - Add 6 new tables

---

## 10. Existing Code That Will Be Modified

### Minimal Changes (isolated feature)
- `convex/schema.ts` - Add new tables (additive only)
- `components/sidebar/sidebar.tsx` - Add "New Board" option
- `app/(main)/[workspaceSlug]/layout.tsx` - Add notification bell to header

### No Breaking Changes
All new functionality is additive. Existing pages, wiki functionality, and AI chat remain unchanged.

---

## Notes

- Use `v.optional()` liberally for flexibility
- All real-time updates via Convex subscriptions
- Progress bar on cards shows subtask completion %
- Tags are creatable per-board with custom colors
- Notifications are workspace-scoped
- Consider adding WebSocket-based presence for "who's viewing this board"

import { defineSchema, defineTable } from "convex/server"
import { v } from "convex/values"

export default defineSchema({
  // Workspaces - allows multiple separate wikis
  workspaces: defineTable({
    name: v.string(),
    slug: v.string(),
    icon: v.optional(v.string()),
    ownerId: v.string(),
    createdAt: v.number(),
  })
    .index("by_slug", ["slug"])
    .index("by_owner", ["ownerId"]),

  // Workspace members
  workspaceMembers: defineTable({
    workspaceId: v.id("workspaces"),
    userId: v.string(),
    role: v.union(v.literal("owner"), v.literal("editor"), v.literal("viewer")),
    joinedAt: v.number(),
  })
    .index("by_workspace", ["workspaceId"])
    .index("by_user", ["userId"])
    .index("by_workspace_user", ["workspaceId", "userId"]),

  // Users lookup for email invitations
  users: defineTable({
    userId: v.string(), // Clerk ID
    email: v.string(),
    name: v.optional(v.string()),
    username: v.optional(v.string()), // User's custom username/handle
    avatar: v.optional(v.string()),
  })
    .index("by_userId", ["userId"])
    .index("by_email", ["email"])
    .index("by_username", ["username"]),

  // Pending invitations
  invitations: defineTable({
    workspaceId: v.id("workspaces"),
    email: v.string(),
    role: v.union(v.literal("editor"), v.literal("viewer")),
    token: v.string(),
    invitedBy: v.string(), // User ID
    status: v.union(v.literal("pending"), v.literal("accepted"), v.literal("revoked")),
    createdAt: v.number(),
  })
    .index("by_workspace", ["workspaceId"])
    .index("by_email", ["email"])
    .index("by_token", ["token"]),

  // Pages belong to a workspace
  pages: defineTable({
    workspaceId: v.id("workspaces"),
    title: v.string(),
    content: v.string(),
    slug: v.string(),
    icon: v.optional(v.string()),
    coverImage: v.optional(v.string()),
    // DEPRECATED: These fields are no longer used after collab rollback
    // Kept as optional to allow existing data to remain valid during migration
    latestVersion: v.optional(v.number()),
    snapshotVersion: v.optional(v.number()),
    parentId: v.optional(v.id("pages")),
    order: v.optional(v.number()), // Order within siblings (same parent)
    tags: v.array(v.string()),
    isArchived: v.boolean(),
    type: v.optional(v.union(v.literal("page"), v.literal("board"))), // page type
    createdBy: v.string(),
    updatedBy: v.string(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_workspace", ["workspaceId", "isArchived"])
    .index("by_slug", ["workspaceId", "slug"])
    .index("by_parent", ["parentId", "isArchived"])
    .index("by_workspace_updated", ["workspaceId", "updatedAt"])
    .index("by_parent_order", ["parentId", "order"])
    .searchIndex("search_content", {
      searchField: "content",
      filterFields: ["workspaceId", "isArchived"],
    })
    .searchIndex("search_title", {
      searchField: "title",
      filterFields: ["workspaceId", "isArchived"],
    }),

  // User favorites (per user per workspace)
  favorites: defineTable({
    userId: v.string(),
    workspaceId: v.id("workspaces"),
    pageId: v.id("pages"),
    createdAt: v.number(),
  })
    .index("by_user_workspace", ["userId", "workspaceId"])
    .index("by_user_page", ["userId", "pageId"]),

  // Wikilinks between pages
  links: defineTable({
    fromPageId: v.id("pages"),
    toPageId: v.optional(v.id("pages")),
    targetTitle: v.string(),
    createdAt: v.number(),
  })
    .index("by_from", ["fromPageId"])
    .index("by_to", ["toPageId"])
    .index("by_title", ["targetTitle"]),

  // Templates (global or per-workspace)
  templates: defineTable({
    workspaceId: v.optional(v.id("workspaces")),
    name: v.string(),
    description: v.string(),
    icon: v.string(),
    category: v.string(),
    frontmatterSchema: v.any(),
    contentTemplate: v.string(),
    order: v.number(),
  })
    .index("by_workspace", ["workspaceId"])
    .index("by_category", ["category"]),

  // AI chat history
  aiChats: defineTable({
    workspaceId: v.id("workspaces"),
    pageId: v.optional(v.id("pages")),
    messages: v.array(
      v.object({
        role: v.union(v.literal("user"), v.literal("assistant")),
        content: v.string(),
        timestamp: v.number(),
      })
    ),
    sourcePagesUsed: v.array(v.id("pages")),
    createdBy: v.string(),
    createdAt: v.number(),
  })
    .index("by_workspace", ["workspaceId"])
    .index("by_page", ["pageId"])
    .index("by_user", ["createdBy"]),

  // Real-time presence - tracks who is viewing/editing a page
  presence: defineTable({
    pageId: v.id("pages"),
    userId: v.string(),
    userName: v.optional(v.string()),
    userAvatar: v.optional(v.string()),
    lastSeen: v.number(),
    isTyping: v.optional(v.boolean()),
    lastTypingAt: v.optional(v.number()),
  })
    .index("by_page", ["pageId"])
    .index("by_user_page", ["userId", "pageId"]),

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
    .index("by_stage_order", ["stageId", "order"]),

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

  // Page version history for recovery
  pageVersions: defineTable({
    pageId: v.id("pages"),
    content: v.string(),
    title: v.string(),
    createdBy: v.string(),
    createdAt: v.number(),
  })
    .index("by_page", ["pageId"])
    .index("by_page_created", ["pageId", "createdAt"]),

  // Notifications
  notifications: defineTable({
    userId: v.string(),               // Recipient
    workspaceId: v.id("workspaces"),
    type: v.union(
      v.literal("mention"),           // Tagged in a card
      v.literal("assigned"),          // Assigned to a card
      v.literal("due_soon"),          // Card due soon
      v.literal("card_moved"),        // Card moved to another stage
      v.literal("workspace_invite"),  // Invited to workspace
      v.literal("invite_accepted"),   // Someone accepted your invite
      v.literal("invite_declined"),   // Someone declined your invite
      v.literal("removed_from_workspace") // Removed from workspace
    ),
    title: v.string(),
    message: v.string(),

    // References
    cardId: v.optional(v.id("scrumCards")),
    boardId: v.optional(v.id("scrumBoards")),
    pageId: v.optional(v.id("pages")),
    invitationId: v.optional(v.id("invitations")),

    // Sender info
    fromUserId: v.optional(v.string()),

    isRead: v.boolean(),
    createdAt: v.number(),
  })
    .index("by_user", ["userId"])
    .index("by_user_unread", ["userId", "isRead"]),

})

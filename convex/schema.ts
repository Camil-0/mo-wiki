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
    avatar: v.optional(v.string()),
  })
    .index("by_userId", ["userId"])
    .index("by_email", ["email"]),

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
    parentId: v.optional(v.id("pages")),
    tags: v.array(v.string()),
    isArchived: v.boolean(),
    createdBy: v.string(),
    updatedBy: v.string(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_workspace", ["workspaceId", "isArchived"])
    .index("by_slug", ["workspaceId", "slug"])
    .index("by_parent", ["parentId", "isArchived"])
    .index("by_workspace_updated", ["workspaceId", "updatedAt"])
    .searchIndex("search_content", {
      searchField: "content",
      filterFields: ["workspaceId", "isArchived"],
    })
    .searchIndex("search_title", {
      searchField: "title",
      filterFields: ["workspaceId", "isArchived"],
    }),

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
  })
    .index("by_page", ["pageId"])
    .index("by_user_page", ["userId", "pageId"]),
})

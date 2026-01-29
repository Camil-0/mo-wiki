import { v } from "convex/values"
import { query, mutation } from "./_generated/server"
import { Id } from "./_generated/dataModel"

// Presence timeout in milliseconds (30 seconds)
const PRESENCE_TIMEOUT = 30 * 1000

// Helper to check workspace membership via page
async function checkPageAccess(
  ctx: { db: any; auth: any },
  pageId: Id<"pages">
) {
  const identity = await ctx.auth.getUserIdentity()
  if (!identity) return null

  const page = await ctx.db.get(pageId)
  if (!page) return null

  const membership = await ctx.db
    .query("workspaceMembers")
    .withIndex("by_workspace_user", (q: any) =>
      q.eq("workspaceId", page.workspaceId).eq("userId", identity.subject)
    )
    .first()

  if (!membership) return null

  // Get user info for display
  const user = await ctx.db
    .query("users")
    .withIndex("by_userId", (q: any) => q.eq("userId", identity.subject))
    .first()

  return {
    userId: identity.subject,
    userName: user?.name || identity.name || "Anonymous",
    userAvatar: user?.avatar || identity.pictureUrl,
  }
}

// Heartbeat - called every 5 seconds while viewing a page
export const heartbeat = mutation({
  args: { pageId: v.id("pages") },
  handler: async (ctx, args) => {
    const userInfo = await checkPageAccess(ctx, args.pageId)
    if (!userInfo) return { success: false }

    const now = Date.now()

    // Check if presence record exists
    const existing = await ctx.db
      .query("presence")
      .withIndex("by_user_page", (q) =>
        q.eq("userId", userInfo.userId).eq("pageId", args.pageId)
      )
      .first()

    if (existing) {
      // Update existing presence
      await ctx.db.patch(existing._id, {
        lastSeen: now,
        userName: userInfo.userName,
        userAvatar: userInfo.userAvatar,
      })
    } else {
      // Create new presence record
      await ctx.db.insert("presence", {
        pageId: args.pageId,
        userId: userInfo.userId,
        userName: userInfo.userName,
        userAvatar: userInfo.userAvatar,
        lastSeen: now,
      })
    }

    return { success: true }
  },
})

// Set typing status - called when user starts/stops typing
export const setTyping = mutation({
  args: {
    pageId: v.id("pages"),
    isTyping: v.boolean(),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity()
    if (!identity) return { success: false }

    const existing = await ctx.db
      .query("presence")
      .withIndex("by_user_page", (q) =>
        q.eq("userId", identity.subject).eq("pageId", args.pageId)
      )
      .first()

    if (existing) {
      await ctx.db.patch(existing._id, {
        isTyping: args.isTyping,
        lastTypingAt: args.isTyping ? Date.now() : existing.lastTypingAt,
      })
    }

    return { success: true }
  },
})

// Leave - called when user leaves the page
export const leave = mutation({
  args: { pageId: v.id("pages") },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity()
    if (!identity) return { success: false }

    const existing = await ctx.db
      .query("presence")
      .withIndex("by_user_page", (q) =>
        q.eq("userId", identity.subject).eq("pageId", args.pageId)
      )
      .first()

    if (existing) {
      await ctx.db.delete(existing._id)
    }

    return { success: true }
  },
})

// Get active viewers for a page (excluding stale presence)
export const getViewers = query({
  args: { pageId: v.id("pages") },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity()
    if (!identity) return []

    const now = Date.now()
    const cutoff = now - PRESENCE_TIMEOUT

    const allPresence = await ctx.db
      .query("presence")
      .withIndex("by_page", (q) => q.eq("pageId", args.pageId))
      .collect()

    // Filter to only active viewers (lastSeen within timeout)
    // Exclude the current user from the list
    const TYPING_TIMEOUT = 5000 // 5 seconds
    const activeViewers = allPresence
      .filter((p) => p.lastSeen > cutoff && p.userId !== identity.subject)
      .map((p) => ({
        _id: p._id,
        userId: p.userId,
        userName: p.userName || "Anonymous",
        userAvatar: p.userAvatar,
        lastSeen: p.lastSeen,
        isTyping: !!(p.isTyping && p.lastTypingAt && (now - p.lastTypingAt) < TYPING_TIMEOUT),
      }))

    return activeViewers
  },
})

// Get all active viewers including current user (for debugging/display)
export const getAllViewers = query({
  args: { pageId: v.id("pages") },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity()
    if (!identity) return []

    const now = Date.now()
    const cutoff = now - PRESENCE_TIMEOUT

    const allPresence = await ctx.db
      .query("presence")
      .withIndex("by_page", (q) => q.eq("pageId", args.pageId))
      .collect()

    return allPresence
      .filter((p) => p.lastSeen > cutoff)
      .map((p) => ({
        _id: p._id,
        userId: p.userId,
        userName: p.userName || "Anonymous",
        userAvatar: p.userAvatar,
        lastSeen: p.lastSeen,
        isCurrentUser: p.userId === identity.subject,
      }))
  },
})

// Cleanup stale presence records (can be called periodically)
export const cleanup = mutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now()
    const cutoff = now - PRESENCE_TIMEOUT * 2 // 1 minute for cleanup

    const stalePresence = await ctx.db
      .query("presence")
      .filter((q) => q.lt(q.field("lastSeen"), cutoff))
      .collect()

    for (const presence of stalePresence) {
      await ctx.db.delete(presence._id)
    }

    return { cleaned: stalePresence.length }
  },
})

import { v } from "convex/values"
import { mutation, query } from "./_generated/server"

// Save a version snapshot (called periodically or before major changes)
export const saveVersion = mutation({
  args: {
    pageId: v.id("pages"),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity()
    if (!identity) throw new Error("Not authenticated")

    const page = await ctx.db.get(args.pageId)
    if (!page) throw new Error("Page not found")

    // Check user has access to the workspace
    const membership = await ctx.db
      .query("workspaceMembers")
      .withIndex("by_workspace_user", (q) =>
        q.eq("workspaceId", page.workspaceId).eq("userId", identity.subject)
      )
      .first()

    if (!membership) throw new Error("Not authorized")

    // Check if we already have a recent version (within last 5 minutes)
    const fiveMinutesAgo = Date.now() - 5 * 60 * 1000
    const recentVersion = await ctx.db
      .query("pageVersions")
      .withIndex("by_page_created", (q) => q.eq("pageId", args.pageId))
      .order("desc")
      .first()

    if (recentVersion && recentVersion.createdAt > fiveMinutesAgo) {
      // Update the recent version instead of creating new one
      await ctx.db.patch(recentVersion._id, {
        content: page.content,
        title: page.title,
        createdBy: identity.subject,
        createdAt: Date.now(),
      })
      return recentVersion._id
    }

    // Create new version
    const versionId = await ctx.db.insert("pageVersions", {
      pageId: args.pageId,
      content: page.content,
      title: page.title,
      createdBy: identity.subject,
      createdAt: Date.now(),
    })

    // Cleanup old versions (keep only last 50)
    const allVersions = await ctx.db
      .query("pageVersions")
      .withIndex("by_page_created", (q) => q.eq("pageId", args.pageId))
      .order("desc")
      .collect()

    if (allVersions.length > 50) {
      const toDelete = allVersions.slice(50)
      for (const version of toDelete) {
        await ctx.db.delete(version._id)
      }
    }

    return versionId
  },
})

// Get version history for a page
export const getVersions = query({
  args: {
    pageId: v.id("pages"),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity()
    if (!identity) return []

    const page = await ctx.db.get(args.pageId)
    if (!page) return []

    // Check access
    const membership = await ctx.db
      .query("workspaceMembers")
      .withIndex("by_workspace_user", (q) =>
        q.eq("workspaceId", page.workspaceId).eq("userId", identity.subject)
      )
      .first()

    if (!membership) return []

    const versions = await ctx.db
      .query("pageVersions")
      .withIndex("by_page_created", (q) => q.eq("pageId", args.pageId))
      .order("desc")
      .take(args.limit || 20)

    // Enrich with user info
    const enrichedVersions = await Promise.all(
      versions.map(async (version) => {
        const user = await ctx.db
          .query("users")
          .withIndex("by_userId", (q) => q.eq("userId", version.createdBy))
          .unique()

        return {
          ...version,
          userName: user?.name || user?.email || "Unknown",
          userAvatar: user?.avatar,
        }
      })
    )

    return enrichedVersions
  },
})

// Get a specific version
export const getVersion = query({
  args: { versionId: v.id("pageVersions") },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity()
    if (!identity) return null

    const version = await ctx.db.get(args.versionId)
    if (!version) return null

    const page = await ctx.db.get(version.pageId)
    if (!page) return null

    // Check access
    const membership = await ctx.db
      .query("workspaceMembers")
      .withIndex("by_workspace_user", (q) =>
        q.eq("workspaceId", page.workspaceId).eq("userId", identity.subject)
      )
      .first()

    if (!membership) return null

    const user = await ctx.db
      .query("users")
      .withIndex("by_userId", (q) => q.eq("userId", version.createdBy))
      .unique()

    return {
      ...version,
      userName: user?.name || user?.email || "Unknown",
      userAvatar: user?.avatar,
    }
  },
})

// Restore a version
export const restoreVersion = mutation({
  args: { versionId: v.id("pageVersions") },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity()
    if (!identity) throw new Error("Not authenticated")

    const version = await ctx.db.get(args.versionId)
    if (!version) throw new Error("Version not found")

    const page = await ctx.db.get(version.pageId)
    if (!page) throw new Error("Page not found")

    // Check access (editor or owner)
    const membership = await ctx.db
      .query("workspaceMembers")
      .withIndex("by_workspace_user", (q) =>
        q.eq("workspaceId", page.workspaceId).eq("userId", identity.subject)
      )
      .first()

    if (!membership || membership.role === "viewer") {
      throw new Error("Not authorized")
    }

    // Save current state as a new version before restoring
    await ctx.db.insert("pageVersions", {
      pageId: page._id,
      content: page.content,
      title: page.title,
      createdBy: identity.subject,
      createdAt: Date.now(),
    })

    // Restore the page
    await ctx.db.patch(page._id, {
      content: version.content,
      title: version.title,
      updatedBy: identity.subject,
      updatedAt: Date.now(),
    })

    return { success: true }
  },
})

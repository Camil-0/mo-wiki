import { v } from "convex/values"
import { mutation, query } from "./_generated/server"

// Get user's favorites for a workspace
export const list = query({
    args: { workspaceId: v.id("workspaces") },
    handler: async (ctx, args) => {
        const identity = await ctx.auth.getUserIdentity()
        if (!identity) return []

        const favorites = await ctx.db
            .query("favorites")
            .withIndex("by_user_workspace", (q) =>
                q.eq("userId", identity.subject).eq("workspaceId", args.workspaceId)
            )
            .order("desc")
            .collect()

        // Get page details for each favorite
        const favoritesWithPages = await Promise.all(
            favorites.map(async (fav) => {
                const page = await ctx.db.get(fav.pageId)
                if (!page || page.isArchived) return null
                return {
                    ...fav,
                    page,
                }
            })
        )

        return favoritesWithPages.filter(Boolean)
    },
})

// Check if a page is favorited
export const isFavorite = query({
    args: { pageId: v.id("pages") },
    handler: async (ctx, args) => {
        const identity = await ctx.auth.getUserIdentity()
        if (!identity) return false

        const favorite = await ctx.db
            .query("favorites")
            .withIndex("by_user_page", (q) =>
                q.eq("userId", identity.subject).eq("pageId", args.pageId)
            )
            .first()

        return !!favorite
    },
})

// Toggle favorite status
export const toggle = mutation({
    args: { pageId: v.id("pages") },
    handler: async (ctx, args) => {
        const identity = await ctx.auth.getUserIdentity()
        if (!identity) throw new Error("Not authenticated")

        const page = await ctx.db.get(args.pageId)
        if (!page) throw new Error("Page not found")

        const existing = await ctx.db
            .query("favorites")
            .withIndex("by_user_page", (q) =>
                q.eq("userId", identity.subject).eq("pageId", args.pageId)
            )
            .first()

        if (existing) {
            await ctx.db.delete(existing._id)
            return { isFavorite: false }
        } else {
            await ctx.db.insert("favorites", {
                userId: identity.subject,
                workspaceId: page.workspaceId,
                pageId: args.pageId,
                createdAt: Date.now(),
            })
            return { isFavorite: true }
        }
    },
})

// Add to favorites
export const add = mutation({
    args: { pageId: v.id("pages") },
    handler: async (ctx, args) => {
        const identity = await ctx.auth.getUserIdentity()
        if (!identity) throw new Error("Not authenticated")

        const page = await ctx.db.get(args.pageId)
        if (!page) throw new Error("Page not found")

        // Check if already favorited
        const existing = await ctx.db
            .query("favorites")
            .withIndex("by_user_page", (q) =>
                q.eq("userId", identity.subject).eq("pageId", args.pageId)
            )
            .first()

        if (existing) return { success: true }

        await ctx.db.insert("favorites", {
            userId: identity.subject,
            workspaceId: page.workspaceId,
            pageId: args.pageId,
            createdAt: Date.now(),
        })

        return { success: true }
    },
})

// Remove from favorites
export const remove = mutation({
    args: { pageId: v.id("pages") },
    handler: async (ctx, args) => {
        const identity = await ctx.auth.getUserIdentity()
        if (!identity) throw new Error("Not authenticated")

        const existing = await ctx.db
            .query("favorites")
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

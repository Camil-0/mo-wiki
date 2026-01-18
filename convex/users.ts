import { v } from "convex/values"
import { mutation, query } from "./_generated/server"

export const store = mutation({
    args: {
        email: v.string(),
        name: v.optional(v.string()),
        avatar: v.optional(v.string()),
    },
    handler: async (ctx, args) => {
        const identity = await ctx.auth.getUserIdentity()
        if (!identity) {
            return
        }

        const userId = identity.subject

        const existingUser = await ctx.db
            .query("users")
            .withIndex("by_userId", (q) => q.eq("userId", userId))
            .unique()

        if (existingUser) {
            if (
                existingUser.email !== args.email ||
                existingUser.name !== args.name ||
                existingUser.avatar !== args.avatar
            ) {
                await ctx.db.patch(existingUser._id, {
                    email: args.email,
                    name: args.name,
                    avatar: args.avatar,
                })
            }
            return existingUser._id
        }

        const newUserId = await ctx.db.insert("users", {
            userId,
            email: args.email,
            name: args.name,
            avatar: args.avatar,
        })

        return newUserId
    },
})

export const getByEmail = query({
    args: { email: v.string() },
    handler: async (ctx, args) => {
        return await ctx.db
            .query("users")
            .withIndex("by_email", (q) => q.eq("email", args.email))
            .unique()
    },
})

export const getCurrentUser = query({
    args: {},
    handler: async (ctx) => {
        const identity = await ctx.auth.getUserIdentity()
        if (!identity) return null

        return await ctx.db
            .query("users")
            .withIndex("by_userId", (q) => q.eq("userId", identity.subject))
            .unique()
    },
})

export const updateProfile = mutation({
    args: {
        name: v.optional(v.string()),
        username: v.optional(v.string()),
    },
    handler: async (ctx, args) => {
        const identity = await ctx.auth.getUserIdentity()
        if (!identity) throw new Error("Not authenticated")

        const user = await ctx.db
            .query("users")
            .withIndex("by_userId", (q) => q.eq("userId", identity.subject))
            .unique()

        if (!user) throw new Error("User not found")

        // Check username uniqueness if provided
        if (args.username) {
            const existingUsername = await ctx.db
                .query("users")
                .withIndex("by_username", (q) => q.eq("username", args.username))
                .first()

            if (existingUsername && existingUsername._id !== user._id) {
                throw new Error("Username already taken")
            }
        }

        const updates: Record<string, any> = {}
        if (args.name !== undefined) updates.name = args.name
        if (args.username !== undefined) updates.username = args.username

        if (Object.keys(updates).length > 0) {
            await ctx.db.patch(user._id, updates)
        }

        return { success: true }
    },
})

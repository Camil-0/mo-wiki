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

        // Buscar invitaciones pendientes para este email y crear notificaciones
        const pendingInvitations = await ctx.db
            .query("invitations")
            .withIndex("by_email", (q) => q.eq("email", args.email))
            .filter((q) => q.eq(q.field("status"), "pending"))
            .collect()

        for (const invitation of pendingInvitations) {
            // Obtener info del workspace e invitador
            const workspace = await ctx.db.get(invitation.workspaceId)
            const inviter = await ctx.db
                .query("users")
                .withIndex("by_userId", (q) => q.eq("userId", invitation.invitedBy))
                .unique()

            // Crear notificación para el nuevo usuario
            await ctx.db.insert("notifications", {
                userId: userId, // El Clerk ID del usuario recién registrado
                workspaceId: invitation.workspaceId,
                type: "workspace_invite",
                title: "Invitación a workspace",
                message: `${inviter?.name || inviter?.email || "Alguien"} te ha invitado a "${workspace?.name || "un workspace"}"`,
                fromUserId: invitation.invitedBy,
                invitationId: invitation._id,
                isRead: false,
                createdAt: Date.now(),
            })
        }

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

export const getByUserId = query({
    args: { odlUserId: v.string() },
    handler: async (ctx, args) => {
        return await ctx.db
            .query("users")
            .withIndex("by_userId", (q) => q.eq("userId", args.odlUserId))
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

        const updates: Record<string, string | undefined> = {}
        if (args.name !== undefined) updates.name = args.name
        if (args.username !== undefined) updates.username = args.username

        if (Object.keys(updates).length > 0) {
            await ctx.db.patch(user._id, updates)
        }

        return { success: true }
    },
})

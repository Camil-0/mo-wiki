
import { v } from "convex/values"
import { mutation, query } from "./_generated/server"

export const getUnreadCount = query({
    args: {},
    handler: async (ctx) => {
        const identity = await ctx.auth.getUserIdentity()
        if (!identity) return 0

        const unread = await ctx.db
            .query("notifications")
            .withIndex("by_user_unread", (q) =>
                q.eq("userId", identity.subject).eq("isRead", false)
            )
            .collect()

        return unread.length
    },
})

export const getNotifications = query({
    args: { limit: v.optional(v.number()) },
    handler: async (ctx, args) => {
        const identity = await ctx.auth.getUserIdentity()
        if (!identity) return []

        const notifications = await ctx.db
            .query("notifications")
            .withIndex("by_user", (q) => q.eq("userId", identity.subject))
            .order("desc")
            .take(args.limit || 20)

        return notifications
    }
})

export const markAsRead = mutation({
    args: { notificationId: v.id("notifications") },
    handler: async (ctx, args) => {
        const identity = await ctx.auth.getUserIdentity()
        if (!identity) throw new Error("Unauthorized")

        // Verify notification belongs to current user
        const notification = await ctx.db.get(args.notificationId)
        if (!notification) throw new Error("Notification not found")
        if (notification.userId !== identity.subject) {
            throw new Error("Cannot mark another user's notification as read")
        }

        await ctx.db.patch(args.notificationId, { isRead: true })
    }
})

export const markAllAsRead = mutation({
    args: {},
    handler: async (ctx) => {
        const identity = await ctx.auth.getUserIdentity()
        if (!identity) throw new Error("Unauthorized")

        const unread = await ctx.db
            .query("notifications")
            .withIndex("by_user_unread", (q) =>
                q.eq("userId", identity.subject).eq("isRead", false)
            )
            .collect()

        for (const notif of unread) {
            await ctx.db.patch(notif._id, { isRead: true })
        }
    }
})

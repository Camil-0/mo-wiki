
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

        // Enrich notifications with workspace and sender info
        const enrichedNotifications = await Promise.all(
            notifications.map(async (notification) => {
                // Get workspace info
                const workspace = await ctx.db.get(notification.workspaceId)

                // Get sender info if available
                let fromUser = null
                if (notification.fromUserId) {
                    fromUser = await ctx.db
                        .query("users")
                        .withIndex("by_userId", (q) => q.eq("userId", notification.fromUserId!))
                        .unique()
                }

                return {
                    ...notification,
                    workspaceName: workspace?.name,
                    workspaceSlug: workspace?.slug,
                    fromUserName: fromUser?.name || fromUser?.email,
                    fromUserAvatar: fromUser?.avatar,
                }
            })
        )

        return enrichedNotifications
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

export const deleteNotification = mutation({
    args: { notificationId: v.id("notifications") },
    handler: async (ctx, args) => {
        const identity = await ctx.auth.getUserIdentity()
        if (!identity) throw new Error("Unauthorized")

        const notification = await ctx.db.get(args.notificationId)
        if (!notification) throw new Error("Notification not found")
        if (notification.userId !== identity.subject) {
            throw new Error("Cannot delete another user's notification")
        }

        await ctx.db.delete(args.notificationId)
    }
})

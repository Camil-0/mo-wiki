
import { v } from "convex/values"
import { mutation, query } from "./_generated/server"

export const getSteps = query({
    args: {
        pageId: v.id("pages"),
        version: v.number(),
    },
    handler: async (ctx, args) => {
        return await ctx.db
            .query("steps")
            .withIndex("by_page_version", (q) =>
                q.eq("pageId", args.pageId).gt("version", args.version)
            )
            .collect()
    },
})

export const sendSteps = mutation({
    args: {
        pageId: v.id("pages"),
        clientId: v.string(),
        steps: v.array(v.string()), // Array of JSON stringified steps
        version: v.number(), // The version the client *thinks* they are appending to
    },
    handler: async (ctx, args) => {
        const page = await ctx.db.get(args.pageId)
        if (!page) throw new Error("Page not found")

        // Current version of the document
        const currentVersion = page.latestVersion || 0

        // If client is out of date, return the steps they missed so they can rebase
        if (args.version !== currentVersion) {
            // Return failure instead of throwing to avoid client-side "Server Error" logs
            return {
                success: false,
                code: "version_mismatch",
                version: currentVersion
            }
        }

        // Identify
        const userId = (await ctx.auth.getUserIdentity())?.subject || "anonymous"

        // Append steps
        let newVersion = currentVersion
        for (const step of args.steps) {
            newVersion++
            await ctx.db.insert("steps", {
                pageId: args.pageId,
                clientId: args.clientId,
                step,
                version: newVersion,
            })
        }

        // Update page version
        await ctx.db.patch(args.pageId, {
            latestVersion: newVersion,
            updatedBy: userId,
            updatedAt: Date.now(),
        })

        return { success: true, version: newVersion }
    },
})

export const getCollabState = query({
    args: { pageId: v.id("pages") },
    handler: async (ctx, args) => {
        const page = await ctx.db.get(args.pageId)
        if (!page) throw new Error("Page not found")
        return {
            version: page.latestVersion || 0,
            snapshotVersion: page.snapshotVersion || 0,
        }
    },
})

export const saveSnapshot = mutation({
    args: {
        pageId: v.id("pages"),
        content: v.string(), // JSON string
        version: v.number(), // The version this content represents
    },
    handler: async (ctx, args) => {
        // Only update if the version is newer than current snapshot
        const page = await ctx.db.get(args.pageId)
        if (!page) throw new Error("Page not found")

        // We only update if the snapshot is moving forward
        const currentSnapshot = page.snapshotVersion || 0
        if (args.version > currentSnapshot) {
            await ctx.db.patch(args.pageId, {
                content: args.content,
                snapshotVersion: args.version,
                // We can optionally clear old steps here to save space!
                // But let's keep them for now for safety.
            })
        }
    }
})

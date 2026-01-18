
import { v } from "convex/values"
import { mutation, query, QueryCtx, MutationCtx } from "./_generated/server"
import { Id, Doc } from "./_generated/dataModel"

// Maximum steps to delete per snapshot save - keep low to avoid read limits
const MAX_STEPS_TO_DELETE_PER_SAVE = 50

// Only clean up steps if we have more than this threshold
const CLEANUP_THRESHOLD = 100

interface PageAccess {
    userId: string
    role: "owner" | "editor" | "viewer"
    page: Doc<"pages">
}

// Helper to check page access (similar to checkMembership in pages.ts)
async function checkPageAccess(
    ctx: QueryCtx | MutationCtx,
    pageId: Id<"pages">
): Promise<PageAccess | null> {
    const identity = await ctx.auth.getUserIdentity()
    if (!identity) {
        return null
    }

    const page = await ctx.db.get(pageId)
    if (!page) {
        return null
    }

    const membership = await ctx.db
        .query("workspaceMembers")
        .withIndex("by_workspace_user", (q) =>
            q.eq("workspaceId", page.workspaceId).eq("userId", identity.subject)
        )
        .first()

    return membership
        ? { userId: identity.subject, role: membership.role, page }
        : null
}

export const getSteps = query({
    args: {
        pageId: v.id("pages"),
        version: v.number(),
    },
    handler: async (ctx, args) => {
        // Check access
        const access = await checkPageAccess(ctx, args.pageId)
        if (!access) {
            return []
        }

        // Limit steps to avoid returning too many at once
        return await ctx.db
            .query("steps")
            .withIndex("by_page_version", (q) =>
                q.eq("pageId", args.pageId).gt("version", args.version)
            )
            .order("asc")
            .take(200) // Limit to 200 steps per query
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
        // Check access - must be editor or owner
        const access = await checkPageAccess(ctx, args.pageId)
        if (!access) {
            throw new Error("Not authorized")
        }
        if (access.role === "viewer") {
            throw new Error("Viewers cannot edit")
        }

        const page = access.page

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
            updatedBy: access.userId,
            updatedAt: Date.now(),
        })

        return { success: true, version: newVersion }
    },
})

export const getCollabState = query({
    args: { pageId: v.id("pages") },
    handler: async (ctx, args) => {
        // Check access
        const access = await checkPageAccess(ctx, args.pageId)
        if (!access) {
            throw new Error("Not authorized")
        }

        const page = access.page
        return {
            version: page.latestVersion || 0,
            snapshotVersion: page.snapshotVersion || 0,
        }
    },
})

// Get initial collab data including pending steps for initial load
export const getInitialCollabData = query({
    args: { pageId: v.id("pages") },
    handler: async (ctx, args) => {
        // Check access
        const access = await checkPageAccess(ctx, args.pageId)
        if (!access) {
            throw new Error("Not authorized")
        }

        const page = access.page
        const latestVersion = page.latestVersion || 0
        const snapshotVersion = page.snapshotVersion || 0

        // Get steps that need to be applied after the snapshot - limit to avoid too many reads
        const pendingSteps = await ctx.db
            .query("steps")
            .withIndex("by_page_version", (q) =>
                q.eq("pageId", args.pageId).gt("version", snapshotVersion)
            )
            .order("asc")
            .take(500) // Limit pending steps to avoid read limits

        return {
            latestVersion,
            snapshotVersion,
            pendingSteps,
            content: page.content || ""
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
        // Check access - must be editor or owner
        const access = await checkPageAccess(ctx, args.pageId)
        if (!access) {
            throw new Error("Not authorized")
        }
        if (access.role === "viewer") {
            throw new Error("Viewers cannot edit")
        }

        const page = access.page

        // We only update if the snapshot is moving forward
        const currentSnapshot = page.snapshotVersion || 0
        if (args.version > currentSnapshot) {
            await ctx.db.patch(args.pageId, {
                content: args.content,
                snapshotVersion: args.version,
                updatedBy: access.userId,
                updatedAt: Date.now(),
            })

            // Only clean up old steps periodically to avoid excessive reads
            // Check how many steps exist below the new snapshot version
            const stepGap = args.version - currentSnapshot

            // Only clean if there's a significant gap (steps to clean)
            if (stepGap > CLEANUP_THRESHOLD) {
                const oldSteps = await ctx.db
                    .query("steps")
                    .withIndex("by_page_version", (q) =>
                        q.eq("pageId", args.pageId).lte("version", args.version)
                    )
                    .take(MAX_STEPS_TO_DELETE_PER_SAVE)

                // Delete old steps
                for (const step of oldSteps) {
                    await ctx.db.delete(step._id)
                }

                return {
                    success: true,
                    stepsDeleted: oldSteps.length,
                    moreToClean: oldSteps.length === MAX_STEPS_TO_DELETE_PER_SAVE
                }
            }

            return { success: true, stepsDeleted: 0, moreToClean: false }
        }

        return { success: true, stepsDeleted: 0, moreToClean: false }
    }
})

// Separate mutation for manual cleanup - can be called periodically
export const cleanupOldSteps = mutation({
    args: {
        pageId: v.id("pages"),
    },
    handler: async (ctx, args) => {
        const access = await checkPageAccess(ctx, args.pageId)
        if (!access || access.role === "viewer") {
            throw new Error("Not authorized")
        }

        const page = access.page
        const snapshotVersion = page.snapshotVersion || 0

        // Delete steps up to snapshot version in small batches
        const oldSteps = await ctx.db
            .query("steps")
            .withIndex("by_page_version", (q) =>
                q.eq("pageId", args.pageId).lte("version", snapshotVersion)
            )
            .take(MAX_STEPS_TO_DELETE_PER_SAVE)

        for (const step of oldSteps) {
            await ctx.db.delete(step._id)
        }

        return {
            deleted: oldSteps.length,
            moreToClean: oldSteps.length === MAX_STEPS_TO_DELETE_PER_SAVE
        }
    }
})


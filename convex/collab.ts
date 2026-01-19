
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
        let latestVersion = page.latestVersion || 0
        const snapshotVersion = page.snapshotVersion || 0

        // AUTO-HEAL: If snapshot is ahead of latest version (should not happen), bump latest
        // This fixes "Version mismatch: editor=28, expected=7" loops
        if (snapshotVersion > latestVersion) {
            // We can't write in a query, but we can return the corrected version so the client syncs
            // The next mutation will update the DB. This is a read-repair strategy.
            latestVersion = snapshotVersion
        }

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
        updatePageContent: v.optional(v.boolean()), // Control whether to update page.content (default: true)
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
        const currentLatest = page.latestVersion || 0

        // Default to true for backwards compatibility
        const shouldUpdateContent = args.updatePageContent ?? true

        if (args.version > currentSnapshot) {
            // Validate: snapshot shouldn't exceed latest version
            if (args.version > currentLatest) {
                console.warn(
                    `[Collab] Snapshot version ${args.version} exceeds latest ${currentLatest}. ` +
                    `Updating latest to match snapshot.`
                )
                await ctx.db.patch(args.pageId, {
                    content: shouldUpdateContent ? args.content : page.content, // Only update content if flag is true
                    snapshotVersion: args.version,
                    latestVersion: args.version, // Bump latest to prevent inconsistency
                    updatedBy: access.userId,
                    updatedAt: Date.now(),
                })

                return {
                    success: true,
                    updated: true,
                    snapshotVersion: args.version,
                    latestVersion: args.version
                }
            }

            // Normal case
            if (shouldUpdateContent) {
                // Update both snapshotVersion AND content (existing behavior)
                await ctx.db.patch(args.pageId, {
                    content: args.content,
                    snapshotVersion: args.version,
                    updatedBy: access.userId,
                    updatedAt: Date.now(),
                })
            } else {
                // Only update snapshotVersion, NOT content (new behavior to prevent query subscription trigger)
                await ctx.db.patch(args.pageId, {
                    snapshotVersion: args.version,
                    updatedBy: access.userId,
                    updatedAt: Date.now(),
                })
            }

            return {
                success: true,
                updated: true,
                snapshotVersion: args.version,
                latestVersion: currentLatest
            }
        }

        // Stale version - return current state
        return {
            success: true,
            updated: false,
            reason: "stale_version",
            currentSnapshot,
            latestVersion: currentLatest
        }
    }
})

// Separate mutation for manual cleanup - call this periodically or via scheduled job
export const cleanupOldSteps = mutation({
    args: {
        pageId: v.id("pages"),
        limit: v.optional(v.number()),
    },
    handler: async (ctx, args) => {
        const access = await checkPageAccess(ctx, args.pageId)
        if (!access || access.role === "viewer") {
            throw new Error("Not authorized")
        }

        const page = access.page
        const snapshotVersion = page.snapshotVersion || 0
        const deleteLimit = args.limit || 25 // Very small batch to avoid limits

        // Delete steps up to snapshot version in small batches
        const oldSteps = await ctx.db
            .query("steps")
            .withIndex("by_page_version", (q) =>
                q.eq("pageId", args.pageId).lte("version", snapshotVersion)
            )
            .take(deleteLimit)

        for (const step of oldSteps) {
            await ctx.db.delete(step._id)
        }

        return {
            deleted: oldSteps.length,
            moreToClean: oldSteps.length === deleteLimit
        }
    }
})

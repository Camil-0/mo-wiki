import { v } from "convex/values"
import { query, internalQuery } from "./_generated/server"

// Internal search for AI assistant (auth handled by API route)
export const internalSearchPages = internalQuery({
  args: {
    workspaceId: v.id("workspaces"),
    query: v.string(),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    if (!args.query.trim()) {
      return []
    }

    // Use Convex search index
    const results = await ctx.db
      .query("pages")
      .withSearchIndex("search_content", (q) =>
        q
          .search("content", args.query)
          .eq("workspaceId", args.workspaceId)
          .eq("isArchived", false)
      )
      .take(args.limit ?? 10)

    return results.map((page) => ({
      _id: page._id,
      title: page.title,
      slug: page.slug,
      icon: page.icon,
      // Return more content for AI context
      snippet: page.content.slice(0, 500) + (page.content.length > 500 ? "..." : ""),
    }))
  },
})

// Full-text search for pages
export const searchPages = query({
  args: {
    workspaceId: v.id("workspaces"),
    query: v.string(),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity()
    if (!identity) {
      return []
    }

    // Check membership
    const membership = await ctx.db
      .query("workspaceMembers")
      .withIndex("by_workspace_user", (q) =>
        q.eq("workspaceId", args.workspaceId).eq("userId", identity.subject)
      )
      .first()

    if (!membership) {
      return []
    }

    if (!args.query.trim()) {
      return []
    }

    // Use Convex search index
    const results = await ctx.db
      .query("pages")
      .withSearchIndex("search_content", (q) =>
        q
          .search("content", args.query)
          .eq("workspaceId", args.workspaceId)
          .eq("isArchived", false)
      )
      .take(args.limit ?? 10)

    return results.map((page) => ({
      _id: page._id,
      title: page.title,
      slug: page.slug,
      icon: page.icon,
      // Extract a snippet of content around the match
      snippet: extractSnippet(page.content, args.query),
    }))
  },
})

// Helper to extract a snippet around the search term
function extractSnippet(content: string, query: string): string {
  const lowerContent = content.toLowerCase()
  const lowerQuery = query.toLowerCase()
  const index = lowerContent.indexOf(lowerQuery)

  if (index === -1) {
    // Return first 150 chars if no match found
    return content.slice(0, 150) + (content.length > 150 ? "..." : "")
  }

  const start = Math.max(0, index - 50)
  const end = Math.min(content.length, index + query.length + 100)

  let snippet = content.slice(start, end)

  if (start > 0) snippet = "..." + snippet
  if (end < content.length) snippet = snippet + "..."

  return snippet
}

// Quick search (just titles, faster)
export const quickSearch = query({
  args: {
    workspaceId: v.id("workspaces"),
    query: v.string(),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity()
    if (!identity) {
      return []
    }

    // Check membership
    const membership = await ctx.db
      .query("workspaceMembers")
      .withIndex("by_workspace_user", (q) =>
        q.eq("workspaceId", args.workspaceId).eq("userId", identity.subject)
      )
      .first()

    if (!membership) {
      return []
    }

    if (!args.query.trim()) {
      // Return recent pages if no query
      const recentPages = await ctx.db
        .query("pages")
        .withIndex("by_workspace", (q) =>
          q.eq("workspaceId", args.workspaceId).eq("isArchived", false)
        )
        .order("desc")
        .take(5)

      return recentPages.map((page) => ({
        _id: page._id,
        title: page.title,
        slug: page.slug,
        icon: page.icon,
      }))
    }

    // Search by title match using search index
    const matches = await ctx.db
      .query("pages")
      .withSearchIndex("search_title", (q) =>
        q
          .search("title", args.query)
          .eq("workspaceId", args.workspaceId)
          .eq("isArchived", false)
      )
      .take(10)

    return matches.map((page) => ({
      _id: page._id,
      title: page.title,
      slug: page.slug,
      icon: page.icon,
    }))
  },
})

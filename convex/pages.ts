import { v } from "convex/values"
import { query, mutation } from "./_generated/server"
import slugify from "slugify"
import { Id } from "./_generated/dataModel"
import { generateUniqueSlug } from "./utils"

// Extract wikilinks from TipTap JSON content
// The content can be either a JSON string (TipTap format) or plain text
function extractWikiLinks(content: string): string[] {
  const seen = new Set<string>()
  const links: string[] = []

  if (!content || content.trim() === "") return []

  // Try to parse as JSON (TipTap format)
  const isJson = content.trim().startsWith("{") || content.trim().startsWith("[")

  if (isJson) {
    try {
      const json = JSON.parse(content)
      // 1. Extract from official wikiLink nodes
      extractWikiLinksFromNode(json, seen, links)

      // 2. Also extract from manual [[Link]] text within TipTap nodes
      extractWikiLinksFromTextNodes(json, seen, links)
      return links
    } catch {
      // Fall through if not valid JSON
    }
  }

  // Fallback or non-JSON content: extract using regex
  // We use [^\]{}]+ to ensure we don't accidentally match across JSON structures
  const WIKILINK_REGEX = /\[\[([^\]{}]+)\]\]/g
  const matches = [...content.matchAll(WIKILINK_REGEX)]
  for (const match of matches) {
    const title = match[1].trim()
    if (!title || seen.has(title.toLowerCase())) continue
    seen.add(title.toLowerCase())
    links.push(title)
  }

  return links
}

// Recursively extract wikilinks from TipTap JSON nodes
function extractWikiLinksFromNode(
  node: any,
  seen: Set<string>,
  links: string[]
): void {
  if (!node) return

  // Check if this is a wikiLink node
  if (node.type === "wikiLink" && node.attrs?.title) {
    const title = String(node.attrs.title).trim()
    if (title && !seen.has(title.toLowerCase())) {
      seen.add(title.toLowerCase())
      links.push(title)
    }
  }

  // Recursively check content array
  if (Array.isArray(node.content)) {
    for (const child of node.content) {
      extractWikiLinksFromNode(child, seen, links)
    }
  }
}

// Helper to find raw [[Links]] inside TipTap text nodes
function extractWikiLinksFromTextNodes(node: any, seen: Set<string>, links: string[]): void {
  if (!node) return

  if (node.type === "text" && typeof node.text === "string") {
    // Search for [[Links]] in the text property
    const WIKILINK_REGEX = /\[\[([^\]{}]+)\]\]/g
    const matches = [...node.text.matchAll(WIKILINK_REGEX)]
    for (const match of matches) {
      const title = match[1].trim()
      if (title && !seen.has(title.toLowerCase())) {
        seen.add(title.toLowerCase())
        links.push(title)
      }
    }
  }

  if (Array.isArray(node.content)) {
    for (const child of node.content) {
      extractWikiLinksFromTextNodes(child, seen, links)
    }
  }
}
function titleToSlug(title: string): string {
  return title
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
}

// Helper to check workspace membership
async function checkMembership(
  ctx: { db: any; auth: any },
  workspaceId: Id<"workspaces">
) {
  const identity = await ctx.auth.getUserIdentity()
  if (!identity) {
    return null
  }

  const membership = await ctx.db
    .query("workspaceMembers")
    .withIndex("by_workspace_user", (q: any) =>
      q.eq("workspaceId", workspaceId).eq("userId", identity.subject)
    )
    .first()

  return membership
    ? { userId: identity.subject, role: membership.role }
    : null
}

// Get all pages in a workspace (not archived)
export const list = query({
  args: { workspaceId: v.id("workspaces") },
  handler: async (ctx, args) => {
    const member = await checkMembership(ctx, args.workspaceId)
    if (!member) {
      return []
    }

    const pages = await ctx.db
      .query("pages")
      .withIndex("by_workspace", (q) =>
        q.eq("workspaceId", args.workspaceId).eq("isArchived", false)
      )
      .collect()

    return pages
  },
})

// Get recent pages in a workspace
export const listRecent = query({
  args: { workspaceId: v.id("workspaces"), limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const member = await checkMembership(ctx, args.workspaceId)
    if (!member) {
      return []
    }

    const pages = await ctx.db
      .query("pages")
      .withIndex("by_workspace", (q) =>
        q.eq("workspaceId", args.workspaceId).eq("isArchived", false)
      )
      .order("desc")
      .take(args.limit ?? 10)

    return pages
  },
})

// Get pages by parent (for tree view)
export const listByParent = query({
  args: {
    workspaceId: v.id("workspaces"),
    parentId: v.optional(v.id("pages")),
  },
  handler: async (ctx, args) => {
    const member = await checkMembership(ctx, args.workspaceId)
    if (!member) {
      return []
    }

    const pages = await ctx.db
      .query("pages")
      .withIndex("by_workspace", (q) =>
        q.eq("workspaceId", args.workspaceId).eq("isArchived", false)
      )
      .collect()

    const pagesForTree = await Promise.all(
      pages.map(async (page) => {
        const child = await ctx.db
          .query("pages")
          .withIndex("by_parent", (q: any) =>
            q.eq("parentId", page._id).eq("isArchived", false)
          )
          .first()
        return {
          ...page,
          hasChildren: !!child,
        }
      })
    )

    return args.parentId
      ? pagesForTree.filter(p => p.parentId === args.parentId)
      : pagesForTree.filter((p) => !p.parentId)
  },
})

// Get a single page by slug
export const getBySlug = query({
  args: { workspaceId: v.id("workspaces"), slug: v.string() },
  handler: async (ctx, args) => {
    const member = await checkMembership(ctx, args.workspaceId)
    if (!member) {
      return null
    }

    const page = await ctx.db
      .query("pages")
      .withIndex("by_slug", (q) =>
        q.eq("workspaceId", args.workspaceId).eq("slug", args.slug)
      )
      .first()

    return page
  },
})

// Get a single page by ID
export const get = query({
  args: { pageId: v.id("pages") },
  handler: async (ctx, args) => {
    const page = await ctx.db.get(args.pageId)
    if (!page) return null

    const member = await checkMembership(ctx, page.workspaceId)
    if (!member) {
      return null
    }

    return page
  },
})

// Create a new page
export const create = mutation({
  args: {
    workspaceId: v.id("workspaces"),
    title: v.string(),
    content: v.optional(v.string()),
    icon: v.optional(v.string()),
    parentId: v.optional(v.id("pages")),
    tags: v.optional(v.array(v.string())),
  },
  handler: async (ctx, args) => {
    const member = await checkMembership(ctx, args.workspaceId)
    if (!member) {
      throw new Error("Not authorized")
    }

    if (member.role === "viewer") {
      throw new Error("Viewers cannot create pages")
    }

    // Generate unique slug within workspace
    const slug = await generateUniqueSlug(ctx, args.workspaceId, args.title)

    const now = Date.now()

    const pageId = await ctx.db.insert("pages", {
      workspaceId: args.workspaceId,
      title: args.title,
      content: args.content ?? "",
      slug,
      icon: args.icon,
      parentId: args.parentId,
      tags: args.tags ?? [],
      isArchived: false,
      createdBy: member.userId,
      updatedBy: member.userId,
      createdAt: now,
      updatedAt: now,
    })

    // Sync wikilinks if initial content provided
    if (args.content) {
      await syncWikiLinks(ctx, pageId, args.workspaceId, args.content, member.userId)
    }

    return { pageId, slug }
  },
})

// Update a page
export const update = mutation({
  args: {
    pageId: v.id("pages"),
    title: v.optional(v.string()),
    content: v.optional(v.string()),
    icon: v.optional(v.string()),
    coverImage: v.optional(v.string()),
    parentId: v.optional(v.id("pages")),
    tags: v.optional(v.array(v.string())),
  },
  handler: async (ctx, args) => {
    const page = await ctx.db.get(args.pageId)
    if (!page) {
      throw new Error("Page not found")
    }

    const member = await checkMembership(ctx, page.workspaceId)
    if (!member) {
      throw new Error("Not authorized")
    }

    if (member.role === "viewer") {
      throw new Error("Viewers cannot edit pages")
    }

    const updates: Record<string, unknown> = {
      updatedBy: member.userId,
      updatedAt: Date.now(),
    }

    if (args.title !== undefined) {
      updates.title = args.title
      // Update slug if title changes
      updates.slug = await generateUniqueSlug(ctx, page.workspaceId, args.title, args.pageId)
    }

    if (args.content !== undefined) updates.content = args.content
    if (args.icon !== undefined) updates.icon = args.icon
    if (args.coverImage !== undefined) updates.coverImage = args.coverImage
    if (args.parentId !== undefined) updates.parentId = args.parentId
    if (args.tags !== undefined) updates.tags = args.tags

    await ctx.db.patch(args.pageId, updates)

    // Sync wikilinks if content changed
    if (args.content !== undefined) {
      await syncWikiLinks(ctx, args.pageId, page.workspaceId, args.content, member.userId)
    }

    return { success: true, slug: updates.slug ?? page.slug }
  },
})

// Duplicate a page (use as template)
export const duplicate = mutation({
  args: {
    pageId: v.id("pages"),
  },
  handler: async (ctx, args) => {
    const sourcePage = await ctx.db.get(args.pageId)
    if (!sourcePage) {
      throw new Error("Page not found")
    }

    const member = await checkMembership(ctx, sourcePage.workspaceId)
    if (!member) {
      throw new Error("Not authorized")
    }

    if (member.role === "viewer") {
      throw new Error("Viewers cannot create pages")
    }

    // Create new title with "Copy of" prefix
    const newTitle = `Copy of ${sourcePage.title}`

    // Generate unique slug for the new page
    const slug = await generateUniqueSlug(ctx, sourcePage.workspaceId, newTitle)

    const now = Date.now()

    const newPageId = await ctx.db.insert("pages", {
      workspaceId: sourcePage.workspaceId,
      title: newTitle,
      content: sourcePage.content,
      slug,
      icon: sourcePage.icon,
      parentId: sourcePage.parentId,
      tags: sourcePage.tags,
      isArchived: false,
      type: sourcePage.type, // Copy the type field (page or board)
      createdBy: member.userId,
      updatedBy: member.userId,
      createdAt: now,
      updatedAt: now,
    })

    // If this is a board type, also duplicate the scrum board
    if (sourcePage.type === "board") {
      // Find the source board
      const sourceBoard = await ctx.db
        .query("scrumBoards")
        .withIndex("by_page", (q: any) => q.eq("pageId", args.pageId))
        .first()

      if (sourceBoard) {
        // Create new board
        const newBoardId = await ctx.db.insert("scrumBoards", {
          workspaceId: sourcePage.workspaceId,
          pageId: newPageId,
          name: newTitle,
          description: sourceBoard.description,
          createdBy: member.userId,
          createdAt: now,
          updatedAt: now,
        })

        // Duplicate the stages
        const sourceStages = await ctx.db
          .query("scrumStages")
          .withIndex("by_board_order", (q: any) => q.eq("boardId", sourceBoard._id))
          .collect()

        for (const stage of sourceStages) {
          await ctx.db.insert("scrumStages", {
            boardId: newBoardId,
            name: stage.name,
            color: stage.color,
            order: stage.order,
            createdAt: now,
          })
        }
        // Note: We don't duplicate cards - template starts fresh
      }
    }

    // Sync wikilinks if content exists
    if (sourcePage.content) {
      await syncWikiLinks(ctx, newPageId, sourcePage.workspaceId, sourcePage.content, member.userId)
    }

    return { pageId: newPageId, slug }
  },
})

// Helper to sync wikilinks when content changes
// Helper to sync wikilinks when content changes
// Helper to sync wikilinks when content changes
async function syncWikiLinks(
  ctx: { db: any },
  pageId: Id<"pages">,
  workspaceId: Id<"workspaces">,
  content: string,
  userId: string
) {
  // Extract wikilinks from content
  const currentWikilinks = extractWikiLinks(content)
  // Normalize to lowercase for consistent comparison
  const currentTitlesLower = new Set(currentWikilinks.map(t => t.toLowerCase()))

  // Get existing links from this page
  const existingLinks = await ctx.db
    .query("links")
    .withIndex("by_from", (q: any) => q.eq("fromPageId", pageId))
    .collect()

  // Determine which links to remove
  // (Links that are in DB but NOT in current content)
  for (const link of existingLinks) {
    if (!currentTitlesLower.has(link.targetTitle.toLowerCase())) {
      await ctx.db.delete(link._id)
    }
  }

  // Determine which links to add
  // (Links that are in current content but NOT in DB)
  // Note: We check against existing DB links to avoid re-inserting
  const existingTitlesLower = new Set(existingLinks.map((l: any) => l.targetTitle.toLowerCase()))

  for (const title of currentWikilinks) {
    // If link already exists, skip (case-insensitive comparison)
    if (existingTitlesLower.has(title.toLowerCase())) continue

    const slug = titleToSlug(title)

    // Try to find target page
    let targetPage = await ctx.db
      .query("pages")
      .withIndex("by_slug", (q: any) =>
        q.eq("workspaceId", workspaceId).eq("slug", slug)
      )
      .first()

    // If page doesn't exist, create it automatically
    if (!targetPage) {
      // Use helper to generate safe slug (handles collisions if any strange case)
      const safeSlug = await generateUniqueSlug(ctx, workspaceId, title)

      const now = Date.now()
      const newPageId = await ctx.db.insert("pages", {
        workspaceId,
        title: title, // Use the link text as title
        content: "",
        slug: safeSlug,
        icon: "📄",
        tags: [],
        isArchived: false,
        createdBy: userId,
        updatedBy: userId,
        createdAt: now,
        updatedAt: now,
      })
      targetPage = { _id: newPageId }
    }

    await ctx.db.insert("links", {
      fromPageId: pageId,
      toPageId: targetPage._id,
      targetTitle: title,
      createdAt: Date.now(),
    })
  }
}

// Archive a page (soft delete)
export const archive = mutation({
  args: { pageId: v.id("pages") },
  handler: async (ctx, args) => {
    const page = await ctx.db.get(args.pageId)
    if (!page) {
      throw new Error("Page not found")
    }

    const member = await checkMembership(ctx, page.workspaceId)
    if (!member) {
      throw new Error("Not authorized")
    }

    if (member.role === "viewer") {
      throw new Error("Viewers cannot archive pages")
    }

    await ctx.db.patch(args.pageId, {
      isArchived: true,
      updatedBy: member.userId,
      updatedAt: Date.now(),
    })

    // Also archive child pages
    const children = await ctx.db
      .query("pages")
      .withIndex("by_parent", (q) =>
        q.eq("parentId", args.pageId).eq("isArchived", false)
      )
      .collect()

    for (const child of children) {
      await ctx.db.patch(child._id, {
        isArchived: true,
        updatedBy: member.userId,
        updatedAt: Date.now(),
      })
    }

    return { success: true }
  },
})

// Restore an archived page
export const restore = mutation({
  args: { pageId: v.id("pages") },
  handler: async (ctx, args) => {
    const page = await ctx.db.get(args.pageId)
    if (!page) {
      throw new Error("Page not found")
    }

    const member = await checkMembership(ctx, page.workspaceId)
    if (!member) {
      throw new Error("Not authorized")
    }

    if (member.role === "viewer") {
      throw new Error("Viewers cannot restore pages")
    }

    await ctx.db.patch(args.pageId, {
      isArchived: false,
      updatedBy: member.userId,
      updatedAt: Date.now(),
    })

    return { success: true }
  },
})

// Get parent hierarchy for breadcrumbs
export const getAncestors = query({
  args: { pageId: v.id("pages") },
  handler: async (ctx, args) => {
    const page = await ctx.db.get(args.pageId)
    if (!page) return []

    const member = await checkMembership(ctx, page.workspaceId)
    if (!member) return []

    const ancestors: Array<{ _id: Id<"pages">; title: string; slug: string; icon?: string }> = []
    let currentPage = page

    // Walk up the parent chain
    while (currentPage.parentId) {
      const parent = await ctx.db.get(currentPage.parentId)
      if (!parent || parent.isArchived) break

      ancestors.unshift({
        _id: parent._id,
        title: parent.title,
        slug: parent.slug,
        icon: parent.icon,
      })
      currentPage = parent
    }

    return ancestors
  },
})

// Get backlinks for a page
export const getBacklinks = query({
  args: { pageId: v.id("pages") },
  handler: async (ctx, args) => {
    const page = await ctx.db.get(args.pageId)
    if (!page) return []

    const member = await checkMembership(ctx, page.workspaceId)
    if (!member) {
      return []
    }

    const links = await ctx.db
      .query("links")
      .withIndex("by_to", (q) => q.eq("toPageId", args.pageId))
      .collect()

    const backlinks = await Promise.all(
      links.map(async (link) => {
        const fromPage = await ctx.db.get(link.fromPageId)
        return fromPage && !fromPage.isArchived
          ? {
            _id: fromPage._id,
            title: fromPage.title,
            slug: fromPage.slug,
            icon: fromPage.icon,
          }
          : null
      })
    )

    return backlinks.filter(Boolean)
  },
})

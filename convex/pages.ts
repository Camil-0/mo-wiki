import { v } from "convex/values"
import { query, mutation } from "./_generated/server"
import slugify from "slugify"
import { Id, Doc } from "./_generated/dataModel"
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

// Get recent pages modified by the current user
export const listRecentByMe = query({
  args: { workspaceId: v.id("workspaces"), limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity()
    if (!identity) return []

    const member = await checkMembership(ctx, args.workspaceId)
    if (!member) return []

    const allPages = await ctx.db
      .query("pages")
      .withIndex("by_workspace", (q) =>
        q.eq("workspaceId", args.workspaceId).eq("isArchived", false)
      )
      .order("desc")
      .collect()

    // Filter by updatedBy = current user
    const myPages = allPages.filter(page => page.updatedBy === identity.subject)

    return myPages.slice(0, args.limit ?? 4)
  },
})

// Get recent pages modified by others (not current user)
export const listRecentByOthers = query({
  args: { workspaceId: v.id("workspaces"), limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity()
    if (!identity) return []

    const member = await checkMembership(ctx, args.workspaceId)
    if (!member) return []

    const allPages = await ctx.db
      .query("pages")
      .withIndex("by_workspace", (q) =>
        q.eq("workspaceId", args.workspaceId).eq("isArchived", false)
      )
      .order("desc")
      .collect()

    // Filter by updatedBy != current user
    const otherPages = allPages.filter(page => page.updatedBy !== identity.subject)

    // Enrich with user info
    const pagesWithUserInfo = await Promise.all(
      otherPages.slice(0, args.limit ?? 4).map(async (page) => {
        const user = await ctx.db
          .query("users")
          .withIndex("by_userId", (q) => q.eq("userId", page.updatedBy))
          .unique()
        return {
          ...page,
          updatedByName: user?.name || user?.email || "Usuario",
          updatedByAvatar: user?.avatar,
        }
      })
    )

    return pagesWithUserInfo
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

    // Filter by parentId and sort by order (then by createdAt as fallback)
    const filtered = args.parentId
      ? pagesForTree.filter(p => p.parentId === args.parentId)
      : pagesForTree.filter((p) => !p.parentId)

    return filtered.sort((a, b) => {
      const orderA = a.order ?? a.createdAt
      const orderB = b.order ?? b.createdAt
      return orderA - orderB
    })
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

    // Save version snapshot before making changes (rate-limited to every 5 minutes)
    if (args.content !== undefined && args.content !== page.content) {
      const fiveMinutesAgo = Date.now() - 5 * 60 * 1000
      const recentVersion = await ctx.db
        .query("pageVersions")
        .withIndex("by_page_created", (q: any) => q.eq("pageId", args.pageId))
        .order("desc")
        .first()

      // Only save a new version if no recent version exists or it's older than 5 minutes
      if (!recentVersion || recentVersion.createdAt < fiveMinutesAgo) {
        await ctx.db.insert("pageVersions", {
          pageId: args.pageId,
          content: page.content, // Save the OLD content before updating
          title: page.title,
          createdBy: member.userId,
          createdAt: Date.now(),
        })
      }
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

// Reorder pages - moves a page to a new position among its siblings
export const reorder = mutation({
  args: {
    pageId: v.id("pages"),
    targetParentId: v.optional(v.id("pages")), // New parent (undefined = root)
    targetIndex: v.number(), // Position among siblings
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
      throw new Error("Viewers cannot reorder pages")
    }

    // Prevent moving a page into itself or its descendants
    if (args.targetParentId) {
      let checkId: Id<"pages"> | undefined = args.targetParentId
      for (let i = 0; i < 100 && checkId; i++) { // Max depth of 100 to prevent infinite loops
        if (checkId === args.pageId) {
          throw new Error("Cannot move a page into itself or its descendants")
        }
        const ancestorPage: Doc<"pages"> | null = await ctx.db.get(checkId)
        if (!ancestorPage) break
        checkId = ancestorPage.parentId
      }
    }

    // Get all siblings at the target location
    const allPages = await ctx.db
      .query("pages")
      .withIndex("by_workspace", (q) =>
        q.eq("workspaceId", page.workspaceId).eq("isArchived", false)
      )
      .collect()

    const siblings = allPages
      .filter(p => {
        if (args.targetParentId) {
          return p.parentId === args.targetParentId
        }
        return !p.parentId
      })
      .filter(p => p._id !== args.pageId) // Exclude the page being moved
      .sort((a, b) => (a.order ?? a.createdAt) - (b.order ?? b.createdAt))

    // Insert the page at the target index and recalculate orders
    const newOrder: { id: Id<"pages">; order: number }[] = []
    let orderValue = 0

    for (let i = 0; i < siblings.length + 1; i++) {
      if (i === args.targetIndex) {
        newOrder.push({ id: args.pageId, order: orderValue })
        orderValue += 1000
      }
      if (i < siblings.length) {
        newOrder.push({ id: siblings[i]._id, order: orderValue })
        orderValue += 1000
      }
    }

    // If targetIndex is beyond the end, add at the end
    if (args.targetIndex >= siblings.length) {
      const existing = newOrder.find(o => o.id === args.pageId)
      if (!existing) {
        newOrder.push({ id: args.pageId, order: orderValue })
      }
    }

    // Update all orders
    for (const { id, order } of newOrder) {
      const updates: Record<string, unknown> = { order }
      if (id === args.pageId) {
        updates.parentId = args.targetParentId
      }
      await ctx.db.patch(id, updates)
    }

    return { success: true }
  },
})

// Move page up within siblings
export const moveUp = mutation({
  args: { pageId: v.id("pages") },
  handler: async (ctx, args) => {
    const page = await ctx.db.get(args.pageId)
    if (!page) throw new Error("Page not found")

    const member = await checkMembership(ctx, page.workspaceId)
    if (!member) throw new Error("Not authorized")
    if (member.role === "viewer") throw new Error("Viewers cannot reorder pages")

    // Get siblings
    const allPages = await ctx.db
      .query("pages")
      .withIndex("by_workspace", (q) =>
        q.eq("workspaceId", page.workspaceId).eq("isArchived", false)
      )
      .collect()

    const siblings = allPages
      .filter(p => {
        if (page.parentId) return p.parentId === page.parentId
        return !p.parentId
      })
      .sort((a, b) => (a.order ?? a.createdAt) - (b.order ?? b.createdAt))

    const currentIndex = siblings.findIndex(p => p._id === args.pageId)
    if (currentIndex <= 0) return { success: false, message: "Already at top" }

    // Swap orders with the previous sibling
    const prevSibling = siblings[currentIndex - 1]
    const currentOrder = page.order ?? page.createdAt
    const prevOrder = prevSibling.order ?? prevSibling.createdAt

    await ctx.db.patch(args.pageId, { order: prevOrder })
    await ctx.db.patch(prevSibling._id, { order: currentOrder })

    return { success: true }
  },
})

// Move page down within siblings
export const moveDown = mutation({
  args: { pageId: v.id("pages") },
  handler: async (ctx, args) => {
    const page = await ctx.db.get(args.pageId)
    if (!page) throw new Error("Page not found")

    const member = await checkMembership(ctx, page.workspaceId)
    if (!member) throw new Error("Not authorized")
    if (member.role === "viewer") throw new Error("Viewers cannot reorder pages")

    // Get siblings
    const allPages = await ctx.db
      .query("pages")
      .withIndex("by_workspace", (q) =>
        q.eq("workspaceId", page.workspaceId).eq("isArchived", false)
      )
      .collect()

    const siblings = allPages
      .filter(p => {
        if (page.parentId) return p.parentId === page.parentId
        return !p.parentId
      })
      .sort((a, b) => (a.order ?? a.createdAt) - (b.order ?? b.createdAt))

    const currentIndex = siblings.findIndex(p => p._id === args.pageId)
    if (currentIndex >= siblings.length - 1) return { success: false, message: "Already at bottom" }

    // Swap orders with the next sibling
    const nextSibling = siblings[currentIndex + 1]
    const currentOrder = page.order ?? page.createdAt
    const nextOrder = nextSibling.order ?? nextSibling.createdAt

    await ctx.db.patch(args.pageId, { order: nextOrder })
    await ctx.db.patch(nextSibling._id, { order: currentOrder })

    return { success: true }
  },
})

// Nest page under the previous sibling
export const nestUnderPrevious = mutation({
  args: { pageId: v.id("pages") },
  handler: async (ctx, args) => {
    const page = await ctx.db.get(args.pageId)
    if (!page) throw new Error("Page not found")

    const member = await checkMembership(ctx, page.workspaceId)
    if (!member) throw new Error("Not authorized")
    if (member.role === "viewer") throw new Error("Viewers cannot nest pages")

    // Get siblings
    const allPages = await ctx.db
      .query("pages")
      .withIndex("by_workspace", (q) =>
        q.eq("workspaceId", page.workspaceId).eq("isArchived", false)
      )
      .collect()

    const siblings = allPages
      .filter(p => {
        if (page.parentId) return p.parentId === page.parentId
        return !p.parentId
      })
      .sort((a, b) => (a.order ?? a.createdAt) - (b.order ?? b.createdAt))

    const currentIndex = siblings.findIndex(p => p._id === args.pageId)
    if (currentIndex <= 0) return { success: false, message: "No previous sibling to nest under" }

    const prevSibling = siblings[currentIndex - 1]

    // Get children of the previous sibling to determine order
    const prevSiblingChildren = allPages
      .filter(p => p.parentId === prevSibling._id)
      .sort((a, b) => (a.order ?? a.createdAt) - (b.order ?? b.createdAt))

    const newOrder = prevSiblingChildren.length > 0
      ? (prevSiblingChildren[prevSiblingChildren.length - 1].order ?? prevSiblingChildren[prevSiblingChildren.length - 1].createdAt) + 1000
      : Date.now()

    await ctx.db.patch(args.pageId, {
      parentId: prevSibling._id,
      order: newOrder,
      updatedAt: Date.now(),
      updatedBy: member.userId,
    })

    return { success: true, newParentId: prevSibling._id }
  },
})

// Move page up one level (unnest)
export const unnest = mutation({
  args: { pageId: v.id("pages") },
  handler: async (ctx, args) => {
    const page = await ctx.db.get(args.pageId)
    if (!page) throw new Error("Page not found")

    const member = await checkMembership(ctx, page.workspaceId)
    if (!member) throw new Error("Not authorized")
    if (member.role === "viewer") throw new Error("Viewers cannot unnest pages")

    if (!page.parentId) {
      return { success: false, message: "Page is already at root level" }
    }

    const parent = await ctx.db.get(page.parentId)
    if (!parent) throw new Error("Parent not found")

    // New parent is the grandparent (or undefined if parent is at root)
    const newParentId = parent.parentId

    // Get siblings at the new level to find the position after the current parent
    const allPages = await ctx.db
      .query("pages")
      .withIndex("by_workspace", (q) =>
        q.eq("workspaceId", page.workspaceId).eq("isArchived", false)
      )
      .collect()

    const newSiblings = allPages
      .filter(p => {
        if (newParentId) return p.parentId === newParentId
        return !p.parentId
      })
      .sort((a, b) => (a.order ?? a.createdAt) - (b.order ?? b.createdAt))

    // Find the parent's index and insert after it
    const parentIndex = newSiblings.findIndex(p => p._id === parent._id)
    let newOrder: number

    if (parentIndex >= 0 && parentIndex < newSiblings.length - 1) {
      // Insert between parent and next sibling
      const parentOrder = parent.order ?? parent.createdAt
      const nextSibling = newSiblings[parentIndex + 1]
      const nextOrder = nextSibling.order ?? nextSibling.createdAt
      newOrder = Math.floor((parentOrder + nextOrder) / 2)
    } else {
      // Insert at the end
      const lastSibling = newSiblings[newSiblings.length - 1]
      newOrder = (lastSibling?.order ?? lastSibling?.createdAt ?? Date.now()) + 1000
    }

    await ctx.db.patch(args.pageId, {
      parentId: newParentId,
      order: newOrder,
      updatedAt: Date.now(),
      updatedBy: member.userId,
    })

    return { success: true, newParentId }
  },
})

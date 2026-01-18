import { v } from "convex/values"
import { query, mutation } from "./_generated/server"
import slugify from "slugify"

// Get all workspaces for the current user
export const list = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity()
    if (!identity) {
      return []
    }

    const userId = identity.subject

    // Get all workspace memberships for this user
    const memberships = await ctx.db
      .query("workspaceMembers")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect()

    // Get the workspace details for each membership
    const workspaces = await Promise.all(
      memberships.map(async (membership) => {
        const workspace = await ctx.db.get(membership.workspaceId)
        if (!workspace) return null
        return {
          ...workspace,
          role: membership.role,
        }
      })
    )

    return workspaces.filter(Boolean)
  },
})

// Get a single workspace by slug
export const getBySlug = query({
  args: { slug: v.string() },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity()
    if (!identity) {
      return null
    }

    const workspace = await ctx.db
      .query("workspaces")
      .withIndex("by_slug", (q) => q.eq("slug", args.slug))
      .first()

    if (!workspace) {
      return null
    }

    // Check if user is a member
    const membership = await ctx.db
      .query("workspaceMembers")
      .withIndex("by_workspace_user", (q) =>
        q.eq("workspaceId", workspace._id).eq("userId", identity.subject)
      )
      .first()

    if (!membership) {
      return null
    }

    return {
      ...workspace,
      role: membership.role,
    }
  },
})

// Create a new workspace
export const create = mutation({
  args: {
    name: v.string(),
    icon: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity()
    if (!identity) {
      throw new Error("Not authenticated")
    }

    const userId = identity.subject

    // Generate a unique slug
    let baseSlug = slugify(args.name, { lower: true, strict: true })
    let slug = baseSlug
    let counter = 1

    // Check for existing slugs and make unique
    while (true) {
      const existing = await ctx.db
        .query("workspaces")
        .withIndex("by_slug", (q) => q.eq("slug", slug))
        .first()

      if (!existing) break
      slug = `${baseSlug}-${counter}`
      counter++
    }

    // Create the workspace
    const workspaceId = await ctx.db.insert("workspaces", {
      name: args.name,
      slug,
      icon: args.icon,
      ownerId: userId,
      createdAt: Date.now(),
    })

    // Add the creator as owner member
    await ctx.db.insert("workspaceMembers", {
      workspaceId,
      userId,
      role: "owner",
      joinedAt: Date.now(),
    })

    return { workspaceId, slug }
  },
})

// Update workspace details
export const update = mutation({
  args: {
    workspaceId: v.id("workspaces"),
    name: v.optional(v.string()),
    icon: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity()
    if (!identity) {
      throw new Error("Not authenticated")
    }

    // Check if user is owner or editor
    const membership = await ctx.db
      .query("workspaceMembers")
      .withIndex("by_workspace_user", (q) =>
        q.eq("workspaceId", args.workspaceId).eq("userId", identity.subject)
      )
      .first()

    if (!membership || membership.role === "viewer") {
      throw new Error("Not authorized")
    }

    const updates: Record<string, unknown> = {}
    if (args.name !== undefined) updates.name = args.name
    if (args.icon !== undefined) updates.icon = args.icon

    if (Object.keys(updates).length > 0) {
      await ctx.db.patch(args.workspaceId, updates)
    }

    return { success: true }
  },
})

// Add a member to workspace
export const addMember = mutation({
  args: {
    workspaceId: v.id("workspaces"),
    userId: v.string(),
    role: v.union(v.literal("editor"), v.literal("viewer")),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity()
    if (!identity) {
      throw new Error("Not authenticated")
    }

    // Check if current user is owner
    const membership = await ctx.db
      .query("workspaceMembers")
      .withIndex("by_workspace_user", (q) =>
        q.eq("workspaceId", args.workspaceId).eq("userId", identity.subject)
      )
      .first()

    if (!membership || membership.role !== "owner") {
      throw new Error("Only owners can add members")
    }

    // Check if user is already a member
    const existingMembership = await ctx.db
      .query("workspaceMembers")
      .withIndex("by_workspace_user", (q) =>
        q.eq("workspaceId", args.workspaceId).eq("userId", args.userId)
      )
      .first()

    if (existingMembership) {
      throw new Error("User is already a member")
    }

    await ctx.db.insert("workspaceMembers", {
      workspaceId: args.workspaceId,
      userId: args.userId,
      role: args.role,
      joinedAt: Date.now(),
    })

    return { success: true }
  },
})

// Remove a member from workspace
export const removeMember = mutation({
  args: {
    workspaceId: v.id("workspaces"),
    userId: v.string(),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity()
    if (!identity) {
      throw new Error("Not authenticated")
    }

    // Check if current user is owner
    const membership = await ctx.db
      .query("workspaceMembers")
      .withIndex("by_workspace_user", (q) =>
        q.eq("workspaceId", args.workspaceId).eq("userId", identity.subject)
      )
      .first()

    if (!membership || membership.role !== "owner") {
      throw new Error("Only owners can remove members")
    }

    // Cannot remove owner
    const targetMembership = await ctx.db
      .query("workspaceMembers")
      .withIndex("by_workspace_user", (q) =>
        q.eq("workspaceId", args.workspaceId).eq("userId", args.userId)
      )
      .first()

    if (!targetMembership) {
      throw new Error("User is not a member")
    }

    if (targetMembership.role === "owner") {
      throw new Error("Cannot remove the owner")
    }

    await ctx.db.delete(targetMembership._id)

    return { success: true }
  },
})

// Get workspace members
export const getMembers = query({
  args: { workspaceId: v.id("workspaces") },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity()
    if (!identity) {
      return []
    }

    // Check if user is a member
    const membership = await ctx.db
      .query("workspaceMembers")
      .withIndex("by_workspace_user", (q) =>
        q.eq("workspaceId", args.workspaceId).eq("userId", identity.subject)
      )
      .first()

    if (!membership) {
      return []
    }

    const members = await ctx.db
      .query("workspaceMembers")
      .withIndex("by_workspace", (q) => q.eq("workspaceId", args.workspaceId))
      .collect()

    const membersWithUserInfo = await Promise.all(
      members.map(async (member) => {
        const user = await ctx.db
          .query("users")
          .withIndex("by_userId", (q) => q.eq("userId", member.userId))
          .unique()

        return {
          ...member,
          name: user?.name,
          username: user?.username,
          email: user?.email,
          avatar: user?.avatar,
          isPending: false,
        }
      })
    )

    // Also get pending invitations
    const invitations = await ctx.db
      .query("invitations")
      .withIndex("by_workspace", (q) => q.eq("workspaceId", args.workspaceId))
      .filter((q) => q.eq(q.field("status"), "pending"))
      .collect()

    const formattedInvitations = invitations.map((inv) => ({
      _id: inv._id,
      userId: inv.email,
      email: inv.email,
      role: inv.role,
      joinedAt: inv.createdAt,
      isPending: true,
    }))

    return [...membersWithUserInfo, ...formattedInvitations]
  },
})

// Invite a user by email or ID
export const inviteUser = mutation({
  args: {
    workspaceId: v.id("workspaces"),
    emailOrId: v.string(),
    role: v.union(v.literal("editor"), v.literal("viewer")),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity()
    if (!identity) {
      throw new Error("Not authenticated")
    }

    // Check permissions (owner only)
    const membership = await ctx.db
      .query("workspaceMembers")
      .withIndex("by_workspace_user", (q) =>
        q.eq("workspaceId", args.workspaceId).eq("userId", identity.subject)
      )
      .first()

    if (!membership || membership.role !== "owner") {
      throw new Error("Only owners can invite members")
    }

    // Check if it looks like an email
    const isEmail = args.emailOrId.includes("@")

    let targetUserId = args.emailOrId

    if (isEmail) {
      // Try to find existing user by email
      const existingUser = await ctx.db
        .query("users")
        .withIndex("by_email", (q) => q.eq("email", args.emailOrId))
        .unique()

      if (existingUser) {
        targetUserId = existingUser.userId
      } else {
        // Create invitation if user not found
        // Check for existing pending invitation
        const existingInvite = await ctx.db
          .query("invitations")
          .withIndex("by_email", (q) => q.eq("email", args.emailOrId))
          .filter((q) => q.eq(q.field("workspaceId"), args.workspaceId))
          .first()

        if (existingInvite) {
          throw new Error("Invitation already sent to this email")
        }

        await ctx.db.insert("invitations", {
          workspaceId: args.workspaceId,
          email: args.emailOrId,
          role: args.role,
          invitedBy: identity.subject,
          token: crypto.randomUUID(),
          status: "pending",
          createdAt: Date.now(),
        })

        return { status: "invited" }
      }
    }

    // Check if already a member
    const existingMember = await ctx.db
      .query("workspaceMembers")
      .withIndex("by_workspace_user", (q) =>
        q.eq("workspaceId", args.workspaceId).eq("userId", targetUserId)
      )
      .first()

    if (existingMember) {
      throw new Error("User is already a member")
    }

    // Add directly
    await ctx.db.insert("workspaceMembers", {
      workspaceId: args.workspaceId,
      userId: targetUserId,
      role: args.role,
      joinedAt: Date.now(),
    })

    return { status: "added" }
  },
})
// Join a workspace via link
export const joinWorkspace = mutation({
  args: { workspaceId: v.id("workspaces") },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity()
    if (!identity) {
      throw new Error("Not authenticated")
    }

    const userId = identity.subject

    // Check if already a member
    const existingMember = await ctx.db
      .query("workspaceMembers")
      .withIndex("by_workspace_user", (q) =>
        q.eq("workspaceId", args.workspaceId).eq("userId", userId)
      )
      .first()

    if (existingMember) {
      return { success: true }
    }

    // Add as editor by default for join links
    await ctx.db.insert("workspaceMembers", {
      workspaceId: args.workspaceId,
      userId,
      role: "editor",
      joinedAt: Date.now(),
    })

    return { success: true }
  },
})

// Get a workspace by ID (used for join flow)
export const getById = query({
  args: { workspaceId: v.id("workspaces") },
  handler: async (ctx, args) => {
    const workspace = await ctx.db.get(args.workspaceId)
    if (!workspace) return null

    return {
      name: workspace.name,
      icon: workspace.icon,
      slug: workspace.slug,
    }
  },
})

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

    // Try to find as workspace member first
    const targetMembership = await ctx.db
      .query("workspaceMembers")
      .withIndex("by_workspace_user", (q) =>
        q.eq("workspaceId", args.workspaceId).eq("userId", args.userId)
      )
      .first()

    if (targetMembership) {
      if (targetMembership.role === "owner") {
        throw new Error("Cannot remove the owner")
      }

      // Get workspace info for notification
      const workspace = await ctx.db.get(args.workspaceId)

      await ctx.db.delete(targetMembership._id)

      // Notify the removed user
      if (workspace) {
        await ctx.db.insert("notifications", {
          userId: args.userId,
          workspaceId: args.workspaceId,
          type: "removed_from_workspace",
          title: "Eliminado del workspace",
          message: `Has sido eliminado del workspace "${workspace.name}"`,
          fromUserId: identity.subject,
          isRead: false,
          createdAt: Date.now(),
        })
      }

      return { success: true }
    }

    // If not found as member, check if userId is actually an email (pending invitation)
    const pendingInvitation = await ctx.db
      .query("invitations")
      .withIndex("by_email", (q) => q.eq("email", args.userId))
      .filter((q) =>
        q.and(
          q.eq(q.field("workspaceId"), args.workspaceId),
          q.eq(q.field("status"), "pending")
        )
      )
      .first()

    if (pendingInvitation) {
      await ctx.db.patch(pendingInvitation._id, { status: "revoked" })
      return { success: true }
    }

    throw new Error("User is not a member or pending invitee")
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

    // Also get pending invitations (exclude those whose email is already a member)
    const invitations = await ctx.db
      .query("invitations")
      .withIndex("by_workspace", (q) => q.eq("workspaceId", args.workspaceId))
      .filter((q) => q.eq(q.field("status"), "pending"))
      .collect()

    // Get emails of existing members to filter out accepted-but-not-cleaned invitations
    const memberEmails = new Set(
      membersWithUserInfo
        .map((m) => m.email?.toLowerCase())
        .filter(Boolean)
    )

    const formattedInvitations = invitations
      .filter((inv) => !memberEmails.has(inv.email.toLowerCase()))
      .map((inv) => ({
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

    // Get workspace info for notifications
    const workspace = await ctx.db.get(args.workspaceId)
    if (!workspace) throw new Error("Workspace not found")

    // Get inviter info
    const inviterUser = await ctx.db
      .query("users")
      .withIndex("by_userId", (q) => q.eq("userId", identity.subject))
      .unique()
    const inviterName = inviterUser?.name || inviterUser?.email || "Alguien"

    if (isEmail) {
      // Try to find existing user by email (case-insensitive)
      const existingUser = await ctx.db
        .query("users")
        .withIndex("by_email", (q) => q.eq("email", args.emailOrId))
        .unique()

      // Also try lowercase version
      const existingUserLower = !existingUser
        ? await ctx.db
            .query("users")
            .withIndex("by_email", (q) => q.eq("email", args.emailOrId.toLowerCase()))
            .unique()
        : null

      const foundUser = existingUser || existingUserLower

      if (foundUser) {
        targetUserId = foundUser.userId
      } else {
        // Create invitation if user not found
        // Check for existing pending invitation
        const existingInvite = await ctx.db
          .query("invitations")
          .withIndex("by_email", (q) => q.eq("email", args.emailOrId))
          .filter((q) =>
            q.and(
              q.eq(q.field("workspaceId"), args.workspaceId),
              q.eq(q.field("status"), "pending")
            )
          )
          .first()

        if (existingInvite) {
          throw new Error("Ya se envió una invitación a este correo")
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
    } else {
      // Not an email - try to find by username
      const userByUsername = await ctx.db
        .query("users")
        .withIndex("by_username", (q) => q.eq("username", args.emailOrId))
        .unique()

      if (userByUsername) {
        targetUserId = userByUsername.userId
      } else {
        // Try by userId directly
        const userByUserId = await ctx.db
          .query("users")
          .withIndex("by_userId", (q) => q.eq("userId", args.emailOrId))
          .unique()

        if (!userByUserId) {
          throw new Error(
            "Ese usuario no se encuentra registrado en la plataforma. Verifica el correo o nombre de usuario."
          )
        }
        targetUserId = userByUserId.userId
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
      throw new Error("Este usuario ya es miembro del workspace")
    }

    // Add directly
    await ctx.db.insert("workspaceMembers", {
      workspaceId: args.workspaceId,
      userId: targetUserId,
      role: args.role,
      joinedAt: Date.now(),
    })

    // Create notification for the invited user
    await ctx.db.insert("notifications", {
      userId: targetUserId,
      workspaceId: args.workspaceId,
      type: "workspace_invite",
      title: "Invitación a workspace",
      message: `${inviterName} te ha invitado a unirte a "${workspace.name}"`,
      fromUserId: identity.subject,
      isRead: false,
      createdAt: Date.now(),
    })

    return { status: "added" }
  },
})
// Check if user is already a member of a workspace
export const checkMembership = query({
  args: { workspaceId: v.id("workspaces") },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity()
    if (!identity) return { isMember: false, isAuthenticated: false }

    const membership = await ctx.db
      .query("workspaceMembers")
      .withIndex("by_workspace_user", (q) =>
        q.eq("workspaceId", args.workspaceId).eq("userId", identity.subject)
      )
      .first()

    return {
      isMember: !!membership,
      isAuthenticated: true,
      role: membership?.role,
    }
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
    const userEmail = identity.email

    // Check if already a member
    const existingMember = await ctx.db
      .query("workspaceMembers")
      .withIndex("by_workspace_user", (q) =>
        q.eq("workspaceId", args.workspaceId).eq("userId", userId)
      )
      .first()

    if (existingMember) {
      return { success: true, alreadyMember: true }
    }

    // Get workspace info for notifications
    const workspace = await ctx.db.get(args.workspaceId)
    if (!workspace) throw new Error("Workspace not found")

    // Check for pending invitation for this email and accept it
    if (userEmail) {
      const pendingInvitation = await ctx.db
        .query("invitations")
        .withIndex("by_email", (q) => q.eq("email", userEmail))
        .filter((q) =>
          q.and(
            q.eq(q.field("workspaceId"), args.workspaceId),
            q.eq(q.field("status"), "pending")
          )
        )
        .first()

      if (pendingInvitation) {
        // Mark invitation as accepted
        await ctx.db.patch(pendingInvitation._id, { status: "accepted" })

        // Add with the role from the invitation
        await ctx.db.insert("workspaceMembers", {
          workspaceId: args.workspaceId,
          userId,
          role: pendingInvitation.role,
          joinedAt: Date.now(),
        })

        // Get user info for notification
        const joiningUser = await ctx.db
          .query("users")
          .withIndex("by_userId", (q) => q.eq("userId", userId))
          .unique()
        const joiningUserName = joiningUser?.name || joiningUser?.email || "Un usuario"

        // Notify workspace owner
        await ctx.db.insert("notifications", {
          userId: workspace.ownerId,
          workspaceId: args.workspaceId,
          type: "invite_accepted",
          title: "Invitación aceptada",
          message: `${joiningUserName} ha aceptado tu invitación a "${workspace.name}"`,
          fromUserId: userId,
          isRead: false,
          createdAt: Date.now(),
        })

        // Delete the related notification if any
        const relatedNotifications = await ctx.db
          .query("notifications")
          .withIndex("by_user", (q) => q.eq("userId", userId))
          .filter((q) =>
            q.and(
              q.eq(q.field("workspaceId"), args.workspaceId),
              q.eq(q.field("type"), "workspace_invite")
            )
          )
          .collect()

        for (const notif of relatedNotifications) {
          await ctx.db.patch(notif._id, { isRead: true })
        }

        return { success: true, role: pendingInvitation.role }
      }
    }

    // No pending invitation, add as editor by default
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

// Accept workspace invitation from notification
export const acceptInvitation = mutation({
  args: { workspaceId: v.id("workspaces") },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity()
    if (!identity) throw new Error("Not authenticated")

    const userId = identity.subject
    const userEmail = identity.email

    // Check if already a member
    const existingMember = await ctx.db
      .query("workspaceMembers")
      .withIndex("by_workspace_user", (q) =>
        q.eq("workspaceId", args.workspaceId).eq("userId", userId)
      )
      .first()

    if (existingMember) {
      // Even if already a member, clean up any lingering pending invitations
      if (userEmail) {
        const pendingInvitations = await ctx.db
          .query("invitations")
          .withIndex("by_email", (q) => q.eq("email", userEmail))
          .filter((q) =>
            q.and(
              q.eq(q.field("workspaceId"), args.workspaceId),
              q.eq(q.field("status"), "pending")
            )
          )
          .collect()
        for (const inv of pendingInvitations) {
          await ctx.db.patch(inv._id, { status: "accepted" })
        }
      }
      return { success: true, alreadyMember: true }
    }

    // Get workspace info
    const workspace = await ctx.db.get(args.workspaceId)
    if (!workspace) throw new Error("Workspace not found")

    // Get accepting user's info
    const acceptingUser = await ctx.db
      .query("users")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .unique()
    const acceptingUserName = acceptingUser?.name || acceptingUser?.email || "Un usuario"

    // Mark pending invitation as accepted
    if (userEmail) {
      const pendingInvitations = await ctx.db
        .query("invitations")
        .withIndex("by_email", (q) => q.eq("email", userEmail))
        .filter((q) =>
          q.and(
            q.eq(q.field("workspaceId"), args.workspaceId),
            q.eq(q.field("status"), "pending")
          )
        )
        .collect()
      for (const inv of pendingInvitations) {
        await ctx.db.patch(inv._id, { status: "accepted" })
      }
    }

    // Determine role from invitation or default to editor
    let role: "editor" | "viewer" = "editor"
    if (userEmail) {
      const inv = await ctx.db
        .query("invitations")
        .withIndex("by_email", (q) => q.eq("email", userEmail))
        .filter((q) => q.eq(q.field("workspaceId"), args.workspaceId))
        .first()
      if (inv) {
        role = inv.role
      }
    }

    // Add as member
    await ctx.db.insert("workspaceMembers", {
      workspaceId: args.workspaceId,
      userId,
      role,
      joinedAt: Date.now(),
    })

    // Notify the workspace owner that invitation was accepted
    await ctx.db.insert("notifications", {
      userId: workspace.ownerId,
      workspaceId: args.workspaceId,
      type: "invite_accepted",
      title: "Invitación aceptada",
      message: `${acceptingUserName} ha aceptado tu invitación a "${workspace.name}"`,
      fromUserId: userId,
      isRead: false,
      createdAt: Date.now(),
    })

    return { success: true, slug: workspace.slug }
  },
})

// Decline workspace invitation
export const declineInvitation = mutation({
  args: { workspaceId: v.id("workspaces") },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity()
    if (!identity) throw new Error("Not authenticated")

    const userId = identity.subject

    // Get workspace info
    const workspace = await ctx.db.get(args.workspaceId)
    if (!workspace) throw new Error("Workspace not found")

    // Get declining user's info
    const decliningUser = await ctx.db
      .query("users")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .unique()
    const decliningUserName = decliningUser?.name || decliningUser?.email || "Un usuario"

    // Remove membership if exists (shouldn't, but just in case)
    const existingMember = await ctx.db
      .query("workspaceMembers")
      .withIndex("by_workspace_user", (q) =>
        q.eq("workspaceId", args.workspaceId).eq("userId", userId)
      )
      .first()

    if (existingMember) {
      await ctx.db.delete(existingMember._id)
    }

    // Notify the workspace owner
    await ctx.db.insert("notifications", {
      userId: workspace.ownerId,
      workspaceId: args.workspaceId,
      type: "invite_declined",
      title: "Invitación rechazada",
      message: `${decliningUserName} ha rechazado tu invitación a "${workspace.name}"`,
      fromUserId: userId,
      isRead: false,
      createdAt: Date.now(),
    })

    return { success: true }
  },
})

// Delete workspace (owner only)
export const deleteWorkspace = mutation({
  args: { workspaceId: v.id("workspaces") },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity()
    if (!identity) throw new Error("Not authenticated")

    const workspace = await ctx.db.get(args.workspaceId)
    if (!workspace) throw new Error("Workspace not found")

    // Only owner can delete
    if (workspace.ownerId !== identity.subject) {
      throw new Error("Only the owner can delete the workspace")
    }

    // Get all members to notify them
    const members = await ctx.db
      .query("workspaceMembers")
      .withIndex("by_workspace", (q) => q.eq("workspaceId", args.workspaceId))
      .collect()

    // Delete all workspace members
    for (const member of members) {
      // Notify non-owner members
      if (member.userId !== identity.subject) {
        await ctx.db.insert("notifications", {
          userId: member.userId,
          workspaceId: args.workspaceId,
          type: "removed_from_workspace",
          title: "Workspace eliminado",
          message: `El workspace "${workspace.name}" ha sido eliminado`,
          fromUserId: identity.subject,
          isRead: false,
          createdAt: Date.now(),
        })
      }
      await ctx.db.delete(member._id)
    }

    // Delete all invitations
    const invitations = await ctx.db
      .query("invitations")
      .withIndex("by_workspace", (q) => q.eq("workspaceId", args.workspaceId))
      .collect()

    for (const inv of invitations) {
      await ctx.db.delete(inv._id)
    }

    // Delete all pages
    const pages = await ctx.db
      .query("pages")
      .withIndex("by_workspace", (q) => q.eq("workspaceId", args.workspaceId).eq("isArchived", false))
      .collect()

    const archivedPages = await ctx.db
      .query("pages")
      .withIndex("by_workspace", (q) => q.eq("workspaceId", args.workspaceId).eq("isArchived", true))
      .collect()

    for (const page of [...pages, ...archivedPages]) {
      await ctx.db.delete(page._id)
    }

    // Delete all scrum boards and related data
    const boards = await ctx.db
      .query("scrumBoards")
      .withIndex("by_workspace", (q) => q.eq("workspaceId", args.workspaceId))
      .collect()

    for (const board of boards) {
      // Delete stages
      const stages = await ctx.db
        .query("scrumStages")
        .withIndex("by_board", (q) => q.eq("boardId", board._id))
        .collect()
      for (const stage of stages) {
        await ctx.db.delete(stage._id)
      }

      // Delete cards and subtasks
      const cards = await ctx.db
        .query("scrumCards")
        .withIndex("by_board", (q) => q.eq("boardId", board._id))
        .collect()
      for (const card of cards) {
        const subtasks = await ctx.db
          .query("scrumSubtasks")
          .withIndex("by_card", (q) => q.eq("cardId", card._id))
          .collect()
        for (const subtask of subtasks) {
          await ctx.db.delete(subtask._id)
        }
        await ctx.db.delete(card._id)
      }

      // Delete tags
      const tags = await ctx.db
        .query("scrumTags")
        .withIndex("by_board", (q) => q.eq("boardId", board._id))
        .collect()
      for (const tag of tags) {
        await ctx.db.delete(tag._id)
      }

      await ctx.db.delete(board._id)
    }

    // Delete notifications for this workspace
    const notifications = await ctx.db
      .query("notifications")
      .filter((q) => q.eq(q.field("workspaceId"), args.workspaceId))
      .collect()

    for (const notif of notifications) {
      await ctx.db.delete(notif._id)
    }

    // Finally delete the workspace itself
    await ctx.db.delete(args.workspaceId)

    return { success: true }
  },
})

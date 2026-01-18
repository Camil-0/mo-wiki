
import { v } from "convex/values"
import { mutation, query } from "./_generated/server"
import { Id } from "./_generated/dataModel"

// --- Boards ---

export const createBoard = mutation({
    args: {
        workspaceId: v.id("workspaces"),
        pageId: v.id("pages"),
        name: v.string(),
        description: v.optional(v.string()),
    },
    handler: async (ctx, args) => {
        const identity = await ctx.auth.getUserIdentity()
        if (!identity) throw new Error("Unauthorized")

        const boardId = await ctx.db.insert("scrumBoards", {
            workspaceId: args.workspaceId,
            pageId: args.pageId,
            name: args.name,
            description: args.description,
            createdBy: identity.subject,
            createdAt: Date.now(),
            updatedAt: Date.now(),
        })

        // Mark the page as a board type
        await ctx.db.patch(args.pageId, { type: "board" })

        // Create default stages
        const defaultStages = [
            { name: "To Do", color: "#64748b" },       // Slate
            { name: "In Progress", color: "#3b82f6" }, // Blue
            { name: "Review", color: "#eab308" },      // Yellow
            { name: "Done", color: "#22c55e" }         // Green
        ]

        for (let i = 0; i < defaultStages.length; i++) {
            await ctx.db.insert("scrumStages", {
                boardId,
                name: defaultStages[i].name,
                color: defaultStages[i].color,
                order: i,
                createdAt: Date.now(),
            })
        }

        return boardId
    },
})

export const getBoard = query({
    args: { boardId: v.id("scrumBoards") },
    handler: async (ctx, args) => {
        return await ctx.db.get(args.boardId)
    },
})

export const getBoardByPage = query({
    args: { pageId: v.id("pages") },
    handler: async (ctx, args) => {
        const board = await ctx.db
            .query("scrumBoards")
            .withIndex("by_page", (q) => q.eq("pageId", args.pageId))
            .first()
        return board
    },
})

// --- Stages ---

export const getStages = query({
    args: { boardId: v.id("scrumBoards") },
    handler: async (ctx, args) => {
        return await ctx.db
            .query("scrumStages")
            .withIndex("by_board_order", (q) => q.eq("boardId", args.boardId))
            .collect()
    },
})

export const createStage = mutation({
    args: {
        boardId: v.id("scrumBoards"),
        name: v.string(),
        color: v.optional(v.string())
    },
    handler: async (ctx, args) => {
        const identity = await ctx.auth.getUserIdentity()
        if (!identity) throw new Error("Unauthorized")

        // Get last order
        const lastStage = await ctx.db
            .query("scrumStages")
            .withIndex("by_board_order", (q) => q.eq("boardId", args.boardId))
            .order("desc")
            .first()

        const order = lastStage ? lastStage.order + 1 : 0

        return await ctx.db.insert("scrumStages", {
            boardId: args.boardId,
            name: args.name,
            color: args.color,
            order,
            createdAt: Date.now()
        })
    },
})

export const updateStageOrder = mutation({
    args: {
        boardId: v.id("scrumBoards"),
        stageIds: v.array(v.id("scrumStages"))
    },
    handler: async (ctx, args) => {
        const identity = await ctx.auth.getUserIdentity()
        if (!identity) throw new Error("Unauthorized")

        // Verify board exists
        const board = await ctx.db.get(args.boardId)
        if (!board) throw new Error("Board not found")

        // Verify all stages belong to this board
        for (const stageId of args.stageIds) {
            const stage = await ctx.db.get(stageId)
            if (!stage) throw new Error(`Stage ${stageId} not found`)
            if (stage.boardId !== args.boardId) {
                throw new Error(`Stage ${stageId} does not belong to the specified board`)
            }
        }

        // Now perform the reorder
        for (let i = 0; i < args.stageIds.length; i++) {
            await ctx.db.patch(args.stageIds[i], { order: i })
        }
    }
})

export const updateStage = mutation({
    args: {
        stageId: v.id("scrumStages"),
        name: v.optional(v.string()),
        color: v.optional(v.string())
    },
    handler: async (ctx, args) => {
        const identity = await ctx.auth.getUserIdentity()
        if (!identity) throw new Error("Unauthorized")

        const { stageId, ...updates } = args
        const cleanUpdates: Record<string, string> = {}
        if (updates.name !== undefined) cleanUpdates.name = updates.name
        if (updates.color !== undefined) cleanUpdates.color = updates.color
        await ctx.db.patch(stageId, cleanUpdates)
    }
})

export const deleteStage = mutation({
    args: { stageId: v.id("scrumStages") },
    handler: async (ctx, args) => {
        const identity = await ctx.auth.getUserIdentity()
        if (!identity) throw new Error("Unauthorized")

        // Get all cards in this stage
        const cards = await ctx.db
            .query("scrumCards")
            .withIndex("by_stage", (q) => q.eq("stageId", args.stageId))
            .collect()

        // Delete all cards and their subtasks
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

        // Delete the stage
        await ctx.db.delete(args.stageId)
    }
})

// --- Cards ---

export const getCards = query({
    args: { boardId: v.id("scrumBoards") },
    handler: async (ctx, args) => {
        return await ctx.db
            .query("scrumCards")
            .withIndex("by_board", (q) => q.eq("boardId", args.boardId))
            .collect()
    },
})

export const getCard = query({
    args: { cardId: v.id("scrumCards") },
    handler: async (ctx, args) => {
        return await ctx.db.get(args.cardId)
    }
})

export const updateCard = mutation({
    args: {
        cardId: v.id("scrumCards"),
        title: v.optional(v.string()),
        description: v.optional(v.string()),
        priority: v.optional(v.union(v.literal("low"), v.literal("medium"), v.literal("high"), v.literal("urgent"))),
        dueDate: v.optional(v.number()),
        tags: v.optional(v.array(v.string())),
        assignees: v.optional(v.array(v.string()))
    },
    handler: async (ctx, args) => {
        const identity = await ctx.auth.getUserIdentity()
        if (!identity) throw new Error("Not authenticated")

        const { cardId, title, description, priority, dueDate, tags, assignees } = args

        // Get current card to check for new assignees
        const currentCard = await ctx.db.get(cardId)
        if (!currentCard) throw new Error("Card not found")

        // Get board for workspace info
        const board = await ctx.db.get(currentCard.boardId)
        if (!board) throw new Error("Board not found")

        // Check for new assignees to notify
        const newAssignees = assignees
            ? assignees.filter(id => !currentCard.assignees.includes(id))
            : []

        // Build update object with only provided fields
        const updates: Record<string, any> = { updatedAt: Date.now() }
        if (title !== undefined) updates.title = title
        if (description !== undefined) updates.description = description
        if (priority !== undefined) updates.priority = priority
        if (dueDate !== undefined) updates.dueDate = dueDate
        if (tags !== undefined) updates.tags = tags
        if (assignees !== undefined) updates.assignees = assignees

        await ctx.db.patch(cardId, updates)

        // Get assigner's name and workspace name for better notification
        const assignerUser = await ctx.db
            .query("users")
            .withIndex("by_userId", (q) => q.eq("userId", identity.subject))
            .unique()
        const assignerName = assignerUser?.name || assignerUser?.email || "Alguien"

        const workspace = await ctx.db.get(board.workspaceId)
        const workspaceName = workspace?.name || ""

        // Create notifications for newly assigned users
        for (const userId of newAssignees) {
            // Don't notify yourself
            if (userId === identity.subject) continue

            await ctx.db.insert("notifications", {
                userId,
                workspaceId: board.workspaceId,
                type: "assigned",
                title: "Nueva tarea asignada",
                message: `${assignerName} te asignó la tarea "${currentCard.title}" en ${workspaceName}`,
                cardId,
                boardId: currentCard.boardId,
                pageId: board.pageId,
                fromUserId: identity.subject,
                isRead: false,
                createdAt: Date.now(),
            })
        }
    }
})

export const deleteCard = mutation({
    args: { cardId: v.id("scrumCards") },
    handler: async (ctx, args) => {
        const identity = await ctx.auth.getUserIdentity()
        if (!identity) throw new Error("Unauthorized")

        // Delete related subtasks
        const subtasks = await ctx.db
            .query("scrumSubtasks")
            .withIndex("by_card", (q) => q.eq("cardId", args.cardId))
            .collect()

        for (const s of subtasks) {
            await ctx.db.delete(s._id)
        }

        await ctx.db.delete(args.cardId)
    }
})

export const createCard = mutation({
    args: {
        boardId: v.id("scrumBoards"),
        stageId: v.id("scrumStages"),
        title: v.string(),
        description: v.optional(v.string()),
        priority: v.optional(v.union(v.literal("low"), v.literal("medium"), v.literal("high"), v.literal("urgent"))),
        dueDate: v.optional(v.number()),
        assignees: v.array(v.string()), // User IDs
        tags: v.array(v.string())
    },
    handler: async (ctx, args) => {
        const identity = await ctx.auth.getUserIdentity()
        if (!identity) throw new Error("Unauthorized")

        // Get last order in stage
        const lastCard = await ctx.db
            .query("scrumCards")
            .withIndex("by_stage_order", (q) => q.eq("stageId", args.stageId))
            .order("desc")
            .first()

        const order = lastCard ? lastCard.order + 1 : 0

        const cardId = await ctx.db.insert("scrumCards", {
            boardId: args.boardId,
            stageId: args.stageId,
            title: args.title,
            description: args.description,
            priority: args.priority,
            dueDate: args.dueDate,
            assignees: args.assignees,
            tags: args.tags,
            subtaskProgress: 0,
            order,
            createdBy: identity.subject,
            createdAt: Date.now(),
            updatedAt: Date.now()
        })

        // Get board for workspace info
        const board = await ctx.db.get(args.boardId)

        // Get creator's name
        const creatorUser = await ctx.db
            .query("users")
            .withIndex("by_userId", (q) => q.eq("userId", identity.subject))
            .unique()
        const creatorName = creatorUser?.name || creatorUser?.email || "Alguien"

        // Get workspace name for the notification message
        let workspaceName = ""
        if (board) {
            const workspace = await ctx.db.get(board.workspaceId)
            workspaceName = workspace?.name || ""
        }

        // Create notifications for assigned users
        if (board) {
            for (const userId of args.assignees) {
                // Don't notify yourself
                if (userId === identity.subject) continue

                await ctx.db.insert("notifications", {
                    userId,
                    workspaceId: board.workspaceId,
                    type: "assigned",
                    title: "Nueva tarea asignada",
                    message: `${creatorName} te asignó la tarea "${args.title}" en ${workspaceName}`,
                    cardId,
                    boardId: args.boardId,
                    pageId: board.pageId,
                    fromUserId: identity.subject,
                    isRead: false,
                    createdAt: Date.now(),
                })
            }
        }

        return cardId
    }
})

export const moveCard = mutation({
    args: {
        cardId: v.id("scrumCards"),
        newStageId: v.id("scrumStages"),
        newOrder: v.number()
    },
    handler: async (ctx, args) => {
        const identity = await ctx.auth.getUserIdentity()
        if (!identity) throw new Error("Unauthorized")

        const card = await ctx.db.get(args.cardId)
        if (!card) throw new Error("Card not found")

        // Verify new stage exists and belongs to the same board
        const newStage = await ctx.db.get(args.newStageId)
        if (!newStage) throw new Error("Stage not found")
        if (newStage.boardId !== card.boardId) {
            throw new Error("Cannot move card to a stage in a different board")
        }

        await ctx.db.patch(args.cardId, {
            stageId: args.newStageId,
            order: args.newOrder,
            updatedAt: Date.now()
        })
    }
})

export const reorderCards = mutation({
    args: {
        stageId: v.id("scrumStages"),
        cardIds: v.array(v.id("scrumCards"))
    },
    handler: async (ctx, args) => {
        const identity = await ctx.auth.getUserIdentity()
        if (!identity) throw new Error("Unauthorized")

        // Verify stage exists
        const stage = await ctx.db.get(args.stageId)
        if (!stage) throw new Error("Stage not found")

        // Verify all cards belong to the same board as this stage
        for (const cardId of args.cardIds) {
            const card = await ctx.db.get(cardId)
            if (!card) throw new Error(`Card ${cardId} not found`)
            if (card.boardId !== stage.boardId) {
                throw new Error(`Card ${cardId} does not belong to the same board as the stage`)
            }
        }

        // Now perform the reorder
        for (let i = 0; i < args.cardIds.length; i++) {
            await ctx.db.patch(args.cardIds[i], {
                stageId: args.stageId, // Ensure all cards belong to this stage
                order: i
            })
        }
    }
})

// --- Subtasks ---

export const getSubtasks = query({
    args: { cardId: v.id("scrumCards") },
    handler: async (ctx, args) => {
        return await ctx.db
            .query("scrumSubtasks")
            .withIndex("by_card_order", (q) => q.eq("cardId", args.cardId))
            .collect()
    }
})

export const createSubtask = mutation({
    args: {
        cardId: v.id("scrumCards"),
        title: v.string()
    },
    handler: async (ctx, args) => {
        const identity = await ctx.auth.getUserIdentity()
        if (!identity) throw new Error("Unauthorized")

        // Get last order
        const lastSubtask = await ctx.db
            .query("scrumSubtasks")
            .withIndex("by_card_order", (q) => q.eq("cardId", args.cardId))
            .order("desc")
            .first()

        const order = lastSubtask ? lastSubtask.order + 1 : 0

        await ctx.db.insert("scrumSubtasks", {
            cardId: args.cardId,
            title: args.title,
            isCompleted: false,
            order,
            createdAt: Date.now()
        })

        // Update card progress
        await updateCardProgress(ctx, args.cardId)
    }
})

export const toggleSubtask = mutation({
    args: { subtaskId: v.id("scrumSubtasks") },
    handler: async (ctx, args) => {
        const identity = await ctx.auth.getUserIdentity()
        if (!identity) throw new Error("Unauthorized")

        const subtask = await ctx.db.get(args.subtaskId)
        if (!subtask) throw new Error("Subtask not found")

        await ctx.db.patch(args.subtaskId, { isCompleted: !subtask.isCompleted })

        // Update card progress
        await updateCardProgress(ctx, subtask.cardId)
    }
})

export const deleteSubtask = mutation({
    args: { subtaskId: v.id("scrumSubtasks") },
    handler: async (ctx, args) => {
        const identity = await ctx.auth.getUserIdentity()
        if (!identity) throw new Error("Unauthorized")

        const subtask = await ctx.db.get(args.subtaskId)
        if (!subtask) return

        await ctx.db.delete(args.subtaskId)

        // Update card progress
        await updateCardProgress(ctx, subtask.cardId)
    }
})

// Helper to calculate and update progress
async function updateCardProgress(ctx: any, cardId: Id<"scrumCards">) {
    const subtasks = await ctx.db
        .query("scrumSubtasks")
        .withIndex("by_card", (q: any) => q.eq("cardId", cardId))
        .collect()

    if (subtasks.length === 0) {
        await ctx.db.patch(cardId, { subtaskProgress: 0 })
        return
    }

    const completed = subtasks.filter((s: any) => s.isCompleted).length
    const progress = Math.round((completed / subtasks.length) * 100)

    await ctx.db.patch(cardId, { subtaskProgress: progress })
}

// --- Tags ---

export const getTags = query({
    args: { boardId: v.id("scrumBoards") },
    handler: async (ctx, args) => {
        return await ctx.db
            .query("scrumTags")
            .withIndex("by_board", (q) => q.eq("boardId", args.boardId))
            .collect()
    }
})

export const createTag = mutation({
    args: {
        boardId: v.id("scrumBoards"),
        name: v.string(),
        color: v.string()
    },
    handler: async (ctx, args) => {
        const identity = await ctx.auth.getUserIdentity()
        if (!identity) throw new Error("Unauthorized")

        return await ctx.db.insert("scrumTags", {
            boardId: args.boardId,
            name: args.name,
            color: args.color,
            createdAt: Date.now()
        })
    }
})

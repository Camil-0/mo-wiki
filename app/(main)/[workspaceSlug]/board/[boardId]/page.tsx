
"use client"

import { useParams } from "next/navigation"
import { Id } from "@/convex/_generated/dataModel"
import { ScrumBoard } from "@/components/scrum/scrum-board"

export default function BoardPage() {
    const params = useParams()
    const boardId = params.boardId as Id<"scrumBoards">

    return (
        <div className="flex h-screen flex-col overflow-hidden bg-background">
            <ScrumBoard boardId={boardId} />
        </div>
    )
}

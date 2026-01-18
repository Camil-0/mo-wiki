"use client"

import React, { createContext, useContext, useState, ReactNode } from "react"

interface PageTitleContextType {
    title: string
    icon?: string
    type?: "page" | "board"
    setPageInfo: (title: string, icon?: string, type?: "page" | "board") => void
}

const PageTitleContext = createContext<PageTitleContextType>({
    title: "",
    icon: undefined,
    type: "page",
    setPageInfo: () => { },
})

export function PageTitleProvider({ children }: { children: ReactNode }) {
    const [title, setTitle] = useState("")
    const [icon, setIcon] = useState<string | undefined>(undefined)
    const [type, setType] = useState<"page" | "board">("page")

    const setPageInfo = (newTitle: string, newIcon?: string, newType?: "page" | "board") => {
        setTitle(newTitle)
        setIcon(newIcon)
        setType(newType || "page")
    }

    return (
        <PageTitleContext.Provider value={{ title, icon, type, setPageInfo }}>
            {children}
        </PageTitleContext.Provider>
    )
}

export function usePageTitle() {
    return useContext(PageTitleContext)
}

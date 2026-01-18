"use client"

import { UserButton } from "@clerk/nextjs"
import Link from "next/link"
import Image from "next/image"
import { IconLayoutKanban, IconFileText } from "@tabler/icons-react"
import { NotificationBell } from "@/components/notifications/notification-bell"
import { PageTitleProvider, usePageTitle } from "@/contexts/page-title-context"

function Header() {
  const { title, icon, type } = usePageTitle()

  return (
    <header className="shrink-0 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 z-50">
      <div className="flex h-12 items-center justify-between px-4 gap-4">
        {/* Left: Logo + Page title */}
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/"
            className="flex items-center shrink-0 transition-opacity hover:opacity-80"
          >
            <Image
              src="/icons/icon-100x100.png"
              alt="CoinEstate Wiki"
              width={28}
              height={28}
              className="rounded"
            />
          </Link>

          {/* Page title - shows when on a page/board */}
          {title && (
            <>
              <div className="text-muted-foreground/40 text-lg">/</div>
              <div className="flex items-center gap-2 min-w-0">
                {type === "board" ? (
                  <IconLayoutKanban className="size-4 text-primary shrink-0" />
                ) : icon ? (
                  <span className="text-base shrink-0">{icon}</span>
                ) : (
                  <IconFileText className="size-4 text-muted-foreground shrink-0" />
                )}
                <span className="text-sm font-medium truncate">{title}</span>
              </div>
            </>
          )}
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-2 shrink-0">
          <NotificationBell />
          <UserButton
            afterSignOutUrl="/sign-in"
            appearance={{
              elements: {
                avatarBox: "size-8",
              },
            }}
          />
        </div>
      </div>
    </header>
  )
}

export default function MainLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <PageTitleProvider>
      <div className="flex h-screen flex-col overflow-hidden bg-background">
        <Header />
        {/* Content takes remaining height */}
        <main className="flex-1 overflow-hidden">{children}</main>
      </div>
    </PageTitleProvider>
  )
}

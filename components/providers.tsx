"use client"

import { ReactNode, useEffect } from "react"
import { ConvexReactClient, useMutation } from "convex/react"
import { ConvexProviderWithClerk } from "convex/react-clerk"
import { ClerkProvider, useAuth, useUser } from "@clerk/nextjs"
import { api } from "@/convex/_generated/api"
import { ThemeProvider } from "next-themes"
import { Toaster } from "sonner"
import { OnboardingModal } from "./auth/onboarding-modal"

const convex = new ConvexReactClient(process.env.NEXT_PUBLIC_CONVEX_URL!)

function UserSync() {
  const { user } = useUser()
  const storeUser = useMutation(api.users.store)

  useEffect(() => {
    if (user) {
      const fallbackName = user.primaryEmailAddress?.emailAddress.split("@")[0] ?? "Anonymous"
      storeUser({
        email: user.primaryEmailAddress?.emailAddress ?? "",
        name: user.fullName ?? user.username ?? fallbackName,
        avatar: user.imageUrl,
      })
    }
  }, [user, storeUser])

  return null
}

function ConvexClientProvider({ children }: { children: ReactNode }) {
  return (
    <ConvexProviderWithClerk client={convex} useAuth={useAuth}>
      <UserSync />
      <OnboardingModal />
      {children}
    </ConvexProviderWithClerk>
  )
}

export function Providers({ children }: { children: ReactNode }) {
  return (
    <ClerkProvider>
      <ConvexClientProvider>
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          enableSystem={false}
          disableTransitionOnChange
        >
          {children}
          <Toaster
            position="bottom-right"
            toastOptions={{
              style: {
                background: "hsl(var(--card))",
                color: "hsl(var(--card-foreground))",
                border: "1px solid hsl(var(--border))",
              },
            }}
          />
        </ThemeProvider>
      </ConvexClientProvider>
    </ClerkProvider>
  )
}

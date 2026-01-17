import { SignUp } from "@clerk/nextjs"

export default function SignUpPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <SignUp
        appearance={{
          elements: {
            formButtonPrimary:
              "bg-primary text-primary-foreground hover:bg-primary/90",
            card: "bg-card shadow-lg",
            headerTitle: "text-foreground",
            headerSubtitle: "text-muted-foreground",
            socialButtonsBlockButton:
              "bg-background border border-input hover:bg-accent",
            formFieldInput:
              "bg-background border-input focus:ring-primary",
            footerActionLink: "text-primary hover:text-primary/80",
          },
        }}
      />
    </div>
  )
}

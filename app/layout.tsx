import type { Metadata } from "next"
import { Raleway } from "next/font/google"
import { Providers } from "@/components/providers"
import "./globals.css"

const raleway = Raleway({
  subsets: ["latin"],
  variable: "--font-raleway",
  display: "swap",
})

export const metadata: Metadata = {
  title: "CoinEstate Wiki",
  description: "Knowledge base interna para CoinEstate",
  icons: {
    icon: "/icons/icon-30x30.png",
    apple: "/icons/icon-100x100.png",
  },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="es" className="dark" suppressHydrationWarning>
      <body className={`${raleway.variable} font-sans antialiased`}>
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}

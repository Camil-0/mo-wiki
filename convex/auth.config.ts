// Clerk JWT issuer domain is derived from the publishable key
// pk_test_Ym9sZC1idWxsZnJvZy0xNi5jbGVyay5hY2NvdW50cy5kZXYk
// decodes to: bold-bullfrog-16.clerk.accounts.dev

export default {
  providers: [
    {
      domain: process.env.CLERK_ISSUER_URL ?? "https://bold-bullfrog-16.clerk.accounts.dev",
      applicationID: "convex",
    },
  ],
}

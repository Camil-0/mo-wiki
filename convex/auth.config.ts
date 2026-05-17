// Clerk JWT issuer domain is derived from the publishable key
// pk_test_YWJvdmUtZG9iZXJtYW4tNTMuY2xlcmsuYWNjb3VudHMuZGV2JA
// decodes to: above-doberman-53.clerk.accounts.dev

export default {
  providers: [
    {
      domain: process.env.CLERK_ISSUER_URL ?? "https://above-doberman-53.clerk.accounts.dev",
      applicationID: "convex",
    },
  ],
}

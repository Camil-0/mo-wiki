import slugify from "slugify"

// Generate a unique slug for a given title within a workspace
export async function generateUniqueSlug(
    ctx: { db: any },
    workspaceId: any,
    title: string,
    excludePageId?: string
): Promise<string> {
    let baseSlug = slugify(title, { lower: true, strict: true }) || "untitled"
    let slug = baseSlug
    let counter = 1

    while (true) {
        const existing = await ctx.db
            .query("pages")
            .withIndex("by_slug", (q: any) =>
                q.eq("workspaceId", workspaceId).eq("slug", slug)
            )
            .first()

        // If no page exists with this slug, or it's the same page we're updating
        if (!existing || (excludePageId && existing._id === excludePageId)) {
            break
        }

        slug = `${baseSlug}-${counter}`
        counter++
    }

    return slug
}

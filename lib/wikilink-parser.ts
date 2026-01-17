// Regex to match [[wikilinks]]
const WIKILINK_REGEX = /\[\[([^\]]+)\]\]/g

export interface WikiLink {
  title: string
  slug: string
}

/**
 * Extract all [[wikilinks]] from content
 * Returns an array of unique wikilink titles and their slugified versions
 */
export function extractWikiLinks(content: string): WikiLink[] {
  const matches = [...content.matchAll(WIKILINK_REGEX)]
  const seen = new Set<string>()
  const links: WikiLink[] = []

  for (const match of matches) {
    const title = match[1].trim()
    if (!title || seen.has(title.toLowerCase())) continue

    seen.add(title.toLowerCase())
    links.push({
      title,
      slug: titleToSlug(title),
    })
  }

  return links
}

/**
 * Convert a wikilink title to a URL-friendly slug
 */
export function titleToSlug(title: string): string {
  return title
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "") // Remove special chars except spaces and hyphens
    .replace(/\s+/g, "-") // Replace spaces with hyphens
    .replace(/-+/g, "-") // Replace multiple hyphens with single
    .replace(/^-|-$/g, "") // Remove leading/trailing hyphens
}

/**
 * Check if a string contains any wikilinks
 */
export function hasWikiLinks(content: string): boolean {
  return WIKILINK_REGEX.test(content)
}

/**
 * Replace wikilinks in content with a custom format
 * Useful for rendering or exporting
 */
export function replaceWikiLinks(
  content: string,
  replacer: (title: string, slug: string) => string
): string {
  return content.replace(WIKILINK_REGEX, (_, title) => {
    const trimmedTitle = title.trim()
    return replacer(trimmedTitle, titleToSlug(trimmedTitle))
  })
}

/**
 * Escape wikilink syntax in text
 * Useful when you want to display [[text]] without it being a link
 */
export function escapeWikiLinks(content: string): string {
  return content.replace(/\[\[/g, "\\[[").replace(/\]\]/g, "\\]]")
}

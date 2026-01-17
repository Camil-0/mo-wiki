# CoinEstate Wiki - Core Functionality Flowchart

## 1. Page Creation Flow

```
┌─────────────────────────────────────────────────────────────────────┐
│                         PAGE CREATION                                │
└─────────────────────────────────────────────────────────────────────┘

User clicks "Nueva página" in sidebar
            │
            ▼
┌───────────────────────┐
│ Navigate to /new      │
│ (new page form)       │
└───────────────────────┘
            │
            ▼
┌───────────────────────┐     ┌────────────────────────┐
│ Optional: Select      │────▶│ Load template content  │
│ template              │     │ and frontmatter        │
└───────────────────────┘     └────────────────────────┘
            │                            │
            ▼                            │
┌───────────────────────┐◀───────────────┘
│ Enter page title      │
│ (required)            │
└───────────────────────┘
            │
            ▼
┌───────────────────────┐
│ Optional: Select      │
│ parent page           │
└───────────────────────┘
            │
            ▼
┌───────────────────────┐
│ Click "Crear página"  │
└───────────────────────┘
            │
            ▼
┌───────────────────────────────────────────────────────────────────┐
│ MUTATION: pages.create                                             │
│ ┌─────────────────────────────────────────────────────────────┐   │
│ │ 1. Check user membership in workspace                        │   │
│ │ 2. Verify role is "owner" or "editor" (not "viewer")        │   │
│ │ 3. Generate unique slug from title (via generateUniqueSlug) │   │
│ │ 4. Insert page record with:                                  │   │
│ │    - workspaceId, title, content, slug                       │   │
│ │    - parentId (optional), tags, icon                         │   │
│ │    - createdBy, updatedBy, timestamps                        │   │
│ │ 5. If content has wikilinks, call syncWikiLinks()           │   │
│ │ 6. Return { pageId, slug }                                   │   │
│ └─────────────────────────────────────────────────────────────┘   │
└───────────────────────────────────────────────────────────────────┘
            │
            ▼
┌───────────────────────┐
│ Redirect to           │
│ /[workspace]/[slug]   │
└───────────────────────┘
```

## 2. Page Editing & Auto-Save Flow

```
┌─────────────────────────────────────────────────────────────────────┐
│                      PAGE EDITING & AUTO-SAVE                        │
└─────────────────────────────────────────────────────────────────────┘

User navigates to /[workspace]/[slug]
            │
            ▼
┌───────────────────────────────────────────────────────────────────┐
│ QUERY: pages.getBySlug (reactive - auto-updates)                   │
│ ┌─────────────────────────────────────────────────────────────┐   │
│ │ 1. Check user membership                                     │   │
│ │ 2. Find page by workspaceId + slug                          │   │
│ │ 3. Return page data (or null if not found)                  │   │
│ └─────────────────────────────────────────────────────────────┘   │
└───────────────────────────────────────────────────────────────────┘
            │
            ▼
┌───────────────────────┐
│ Load TiptapEditor     │
│ with page.content     │
│ (parsed from JSON)    │
└───────────────────────┘
            │
            ▼
┌───────────────────────┐
│ User types in editor  │
└───────────────────────┘
            │
            ▼
┌───────────────────────────────────────────────────────────────────┐
│ DEBOUNCED AUTO-SAVE (1.5 seconds)                                  │
│ ┌─────────────────────────────────────────────────────────────┐   │
│ │ 1. onUpdate callback triggers                               │   │
│ │ 2. Debounce waits 1.5s after last keystroke                 │   │
│ │ 3. Show "Guardando..." indicator                            │   │
│ │ 4. Call MUTATION: pages.update                              │   │
│ └─────────────────────────────────────────────────────────────┘   │
└───────────────────────────────────────────────────────────────────┘
            │
            ▼
┌───────────────────────────────────────────────────────────────────┐
│ MUTATION: pages.update                                             │
│ ┌─────────────────────────────────────────────────────────────┐   │
│ │ 1. Get page by ID                                            │   │
│ │ 2. Check membership and role (owner/editor)                  │   │
│ │ 3. Update fields (content, title, icon, etc.)               │   │
│ │ 4. If title changed: generate new slug                       │   │
│ │ 5. If content changed: syncWikiLinks()                       │   │
│ │ 6. Update updatedBy and updatedAt                           │   │
│ │ 7. Return { success, slug }                                  │   │
│ └─────────────────────────────────────────────────────────────┘   │
└───────────────────────────────────────────────────────────────────┘
            │
            ▼
┌───────────────────────┐
│ Show "Guardado" ✓     │
│ (2s then hide)        │
└───────────────────────┘

Alternative: Cmd+S for immediate save
┌───────────────────────┐
│ User presses Cmd+S    │
└───────────────────────┘
            │
            ▼
┌───────────────────────┐
│ Skip debounce,        │
│ save immediately      │
└───────────────────────┘
```

## 3. Wikilink Creation & Navigation Flow

```
┌─────────────────────────────────────────────────────────────────────┐
│                    WIKILINK CREATION & NAVIGATION                    │
└─────────────────────────────────────────────────────────────────────┘

User types "[[" in editor
            │
            ▼
┌───────────────────────────────────────────────────────────────────┐
│ TIPTAP WIKILINK EXTENSION (Input Rule)                             │
│ ┌─────────────────────────────────────────────────────────────┐   │
│ │ Pattern: /\[\[([^\]]+)\]\]$/                                 │   │
│ │ Converts [[text]] to wikiLink node with title attribute      │   │
│ └─────────────────────────────────────────────────────────────┘   │
└───────────────────────────────────────────────────────────────────┘
            │
            ▼
┌───────────────────────┐
│ Wikilink rendered as  │
│ styled inline node    │
│ (amber background)    │
└───────────────────────┘
            │
            ▼
┌───────────────────────┐
│ On save, content      │
│ includes wikiLink     │
│ nodes in JSON         │
└───────────────────────┘
            │
            ▼
┌───────────────────────────────────────────────────────────────────┐
│ syncWikiLinks() in pages.update                                    │
│ ┌─────────────────────────────────────────────────────────────┐   │
│ │ 1. Extract [[titles]] from content with regex               │   │
│ │ 2. Get existing links from this page                        │   │
│ │ 3. Remove links no longer in content                        │   │
│ │ 4. For each new link:                                        │   │
│ │    a. Convert title to slug                                  │   │
│ │    b. Search for target page by slug                         │   │
│ │    c. If NOT found: CREATE new page automatically!           │   │
│ │    d. Insert link record (fromPageId → toPageId)            │   │
│ └─────────────────────────────────────────────────────────────┘   │
└───────────────────────────────────────────────────────────────────┘

User clicks on wikilink
            │
            ▼
┌───────────────────────────────────────────────────────────────────┐
│ onWikiLinkClick(title) callback                                    │
│ ┌─────────────────────────────────────────────────────────────┐   │
│ │ 1. Convert title to slug (titleToSlug)                       │   │
│ │ 2. router.push(`/${workspaceSlug}/${targetSlug}`)           │   │
│ └─────────────────────────────────────────────────────────────┘   │
└───────────────────────────────────────────────────────────────────┘
            │
            ▼
┌───────────────────────┐
│ Navigate to target    │
│ page (created if new) │
└───────────────────────┘
```

## 4. Page Hierarchy (Parent/Child) Flow

```
┌─────────────────────────────────────────────────────────────────────┐
│                      PAGE HIERARCHY                                  │
└─────────────────────────────────────────────────────────────────────┘

Creating a child page:
┌───────────────────────┐
│ On new page form,     │
│ select parent from    │
│ dropdown              │
└───────────────────────┘
            │
            ▼
┌───────────────────────┐
│ pages.create with     │
│ parentId set          │
└───────────────────────┘

Displaying hierarchy in sidebar:
┌───────────────────────────────────────────────────────────────────┐
│ QUERY: pages.listByParent                                          │
│ ┌─────────────────────────────────────────────────────────────┐   │
│ │ 1. If parentId provided: get children of that page          │   │
│ │ 2. If no parentId: get root pages (where parentId is null)  │   │
│ │ 3. Filter out archived pages                                 │   │
│ └─────────────────────────────────────────────────────────────┘   │
└───────────────────────────────────────────────────────────────────┘
            │
            ▼
┌───────────────────────────────────────────────────────────────────┐
│ PageTree component (recursive)                                     │
│ ┌─────────────────────────────────────────────────────────────┐   │
│ │ For each page:                                               │   │
│ │   - Render PageItem                                          │   │
│ │   - If expanded & has children: render nested PageTree       │   │
│ └─────────────────────────────────────────────────────────────┘   │
└───────────────────────────────────────────────────────────────────┘

Breadcrumb navigation:
┌───────────────────────────────────────────────────────────────────┐
│ QUERY: pages.getAncestors                                          │
│ ┌─────────────────────────────────────────────────────────────┐   │
│ │ 1. Start from current page                                   │   │
│ │ 2. Walk up parentId chain                                    │   │
│ │ 3. Collect ancestors in order (root → ... → parent)         │   │
│ │ 4. Return array of { _id, title, slug, icon }               │   │
│ └─────────────────────────────────────────────────────────────┘   │
└───────────────────────────────────────────────────────────────────┘
            │
            ▼
┌───────────────────────┐
│ Breadcrumbs:          │
│ Workspace > Parent >  │
│ Current Page          │
└───────────────────────┘
```

## 5. Real-Time Collaboration Flow

```
┌─────────────────────────────────────────────────────────────────────┐
│                    REAL-TIME COLLABORATION                           │
└─────────────────────────────────────────────────────────────────────┘

User A opens page /[workspace]/[slug]
            │
            ▼
┌───────────────────────────────────────────────────────────────────┐
│ usePresence hook activates                                         │
│ ┌─────────────────────────────────────────────────────────────┐   │
│ │ 1. Call heartbeat mutation immediately                       │   │
│ │ 2. Start 5-second interval for heartbeat                     │   │
│ │ 3. Subscribe to getViewers query (reactive)                  │   │
│ └─────────────────────────────────────────────────────────────┘   │
└───────────────────────────────────────────────────────────────────┘
            │
            ▼
┌───────────────────────────────────────────────────────────────────┐
│ MUTATION: presence.heartbeat                                       │
│ ┌─────────────────────────────────────────────────────────────┐   │
│ │ 1. Check page access (membership)                            │   │
│ │ 2. Upsert presence record:                                   │   │
│ │    - pageId, userId, userName, userAvatar, lastSeen=now     │   │
│ └─────────────────────────────────────────────────────────────┘   │
└───────────────────────────────────────────────────────────────────┘

User B opens same page
            │
            ▼
┌───────────────────────────────────────────────────────────────────┐
│ User B's heartbeat creates their presence record                   │
│ ┌─────────────────────────────────────────────────────────────┐   │
│ │ Convex subscription notifies User A                         │   │
│ │ User A sees User B's avatar in ActiveViewers component       │   │
│ └─────────────────────────────────────────────────────────────┘   │
└───────────────────────────────────────────────────────────────────┘

User B edits and saves
            │
            ▼
┌───────────────────────────────────────────────────────────────────┐
│ Content Change Detection (User A's side)                           │
│ ┌─────────────────────────────────────────────────────────────┐   │
│ │ 1. useQuery(pages.getBySlug) updates with new content        │   │
│ │ 2. useEffect detects page.content !== lastKnownContent       │   │
│ │ 3. Set externalUpdate = true                                 │   │
│ │ 4. Show toast: "Página actualizada por otro usuario"        │   │
│ │ 5. Show warning banner with "Recargar" button               │   │
│ └─────────────────────────────────────────────────────────────┘   │
└───────────────────────────────────────────────────────────────────┘
            │
            ▼
┌───────────────────────┐
│ User A clicks         │
│ "Recargar"            │
└───────────────────────┘
            │
            ▼
┌───────────────────────────────────────────────────────────────────┐
│ editorRef.current.setContent(newContent)                           │
│ ┌─────────────────────────────────────────────────────────────┐   │
│ │ TipTap editor reloads with User B's content                  │   │
│ │ Clear externalUpdate flag                                    │   │
│ └─────────────────────────────────────────────────────────────┘   │
└───────────────────────────────────────────────────────────────────┘

User leaves page (unmount or navigate away)
            │
            ▼
┌───────────────────────────────────────────────────────────────────┐
│ MUTATION: presence.leave                                           │
│ ┌─────────────────────────────────────────────────────────────┐   │
│ │ 1. Find presence record for this user + page                 │   │
│ │ 2. Delete it                                                 │   │
│ └─────────────────────────────────────────────────────────────┘   │
└───────────────────────────────────────────────────────────────────┘

Stale presence cleanup (30s timeout)
            │
            ▼
┌───────────────────────────────────────────────────────────────────┐
│ QUERY: presence.getViewers filters lastSeen > (now - 30s)          │
│ Users who stopped sending heartbeats are excluded automatically    │
└───────────────────────────────────────────────────────────────────┘
```

## 6. Workspace Membership & Roles Flow

```
┌─────────────────────────────────────────────────────────────────────┐
│                    WORKSPACE MEMBERSHIP & ROLES                      │
└─────────────────────────────────────────────────────────────────────┘

Creating a workspace:
┌───────────────────────┐
│ User fills form at    │
│ /new-workspace        │
└───────────────────────┘
            │
            ▼
┌───────────────────────────────────────────────────────────────────┐
│ MUTATION: workspaces.create                                        │
│ ┌─────────────────────────────────────────────────────────────┐   │
│ │ 1. Verify user is authenticated                              │   │
│ │ 2. Generate unique slug                                      │   │
│ │ 3. Insert workspace                                          │   │
│ │ 4. Insert workspaceMember with role="owner"                 │   │
│ └─────────────────────────────────────────────────────────────┘   │
└───────────────────────────────────────────────────────────────────┘

Inviting a member:
┌───────────────────────┐
│ Owner goes to         │
│ /[workspace]/settings │
└───────────────────────┘
            │
            ▼
┌───────────────────────┐
│ Enter email/userId    │
│ Select role           │
│ (editor/viewer)       │
└───────────────────────┘
            │
            ▼
┌───────────────────────────────────────────────────────────────────┐
│ MUTATION: workspaces.addMember                                     │
│ ┌─────────────────────────────────────────────────────────────┐   │
│ │ 1. Check caller is owner/editor of workspace                 │   │
│ │ 2. Look up user by userId or email                           │   │
│ │ 3. If user found: insert workspaceMember                     │   │
│ │ 4. If not found by email: create invitation record           │   │
│ └─────────────────────────────────────────────────────────────┘   │
└───────────────────────────────────────────────────────────────────┘

Role permissions:
┌─────────────────────────────────────────────────────────────────┐
│ ROLE        │ CREATE │ EDIT │ VIEW │ DELETE │ INVITE │ SETTINGS │
├─────────────────────────────────────────────────────────────────┤
│ owner       │   ✓    │  ✓   │  ✓   │   ✓    │   ✓    │    ✓     │
│ editor      │   ✓    │  ✓   │  ✓   │   ✓    │   ✓    │    ✗     │
│ viewer      │   ✗    │  ✗   │  ✓   │   ✗    │   ✗    │    ✗     │
└─────────────────────────────────────────────────────────────────┘

Access check (every query/mutation):
┌───────────────────────────────────────────────────────────────────┐
│ checkMembership(ctx, workspaceId)                                  │
│ ┌─────────────────────────────────────────────────────────────┐   │
│ │ 1. Get current user identity from ctx.auth                   │   │
│ │ 2. Query workspaceMembers by (workspaceId, userId)          │   │
│ │ 3. Return { userId, role } or null if not a member          │   │
│ └─────────────────────────────────────────────────────────────┘   │
└───────────────────────────────────────────────────────────────────┘
```

## 7. Search Flow

```
┌─────────────────────────────────────────────────────────────────────┐
│                           SEARCH                                     │
└─────────────────────────────────────────────────────────────────────┘

User presses Cmd+K
            │
            ▼
┌───────────────────────┐
│ SearchCommand dialog  │
│ opens (cmdk)          │
└───────────────────────┘
            │
            ▼
┌───────────────────────┐
│ User types query      │
│ (debounced 300ms)     │
└───────────────────────┘
            │
            ▼
┌───────────────────────────────────────────────────────────────────┐
│ QUERY: search.searchPages                                          │
│ ┌─────────────────────────────────────────────────────────────┐   │
│ │ 1. Check membership                                          │   │
│ │ 2. Use Convex search index on content field                  │   │
│ │ 3. Filter by workspaceId and isArchived=false               │   │
│ │ 4. Return matching pages with title, slug, icon             │   │
│ └─────────────────────────────────────────────────────────────┘   │
└───────────────────────────────────────────────────────────────────┘
            │
            ▼
┌───────────────────────┐
│ Display results       │
│ User selects page     │
└───────────────────────┘
            │
            ▼
┌───────────────────────┐
│ Navigate to           │
│ /[workspace]/[slug]   │
└───────────────────────┘
```

---

## Verification Checklist

### 1. Page Creation ✅ VERIFIED
- [x] User can create page with title only - `app/(main)/[workspaceSlug]/new/page.tsx:62-78`
- [x] User can select template during creation - TemplateSelector + TemplateForm components
- [x] User can set parent page - Added Select component with pages list
- [x] Slug is auto-generated and unique - `convex/utils.ts:generateUniqueSlug`
- [x] Viewer role cannot create pages - `convex/pages.ts:184-186` checks role
- [x] Page appears in sidebar after creation - PageTree uses reactive query

### 2. Page Editing ✅ VERIFIED
- [x] Editor loads with existing content - `[slug]/page.tsx:117-123` parses JSON
- [x] Auto-save triggers after 1.5s of inactivity - `tiptap-editor.tsx:43-56` debounce
- [x] Save indicator shows status - SaveIndicator component with 4 states
- [x] Cmd+S saves immediately - `tiptap-editor.tsx:114-132` keydown handler
- [x] Viewer role sees read-only editor - `canEdit` prop based on role
- [x] Title changes update the slug - `convex/pages.ts:248-251`

### 3. Wikilinks ✅ VERIFIED
- [x] Typing [[text]] creates wikilink node - `wikilink-extension.ts:92-102` inputRule
- [x] Wikilink is styled (amber background) - `globals.css:88-114` .wiki-link classes
- [x] Clicking wikilink navigates to target page - `[slug]/page.tsx:99-103` handleWikiLinkClick
- [x] Non-existent pages are auto-created on save - `convex/pages.ts:318-338` syncWikiLinks
- [x] Links are stored in links table - `convex/pages.ts:340-345` insert link
- [x] Backlinks query returns incoming links - `convex/pages.ts:452-485` getBacklinks

### 4. Page Hierarchy ✅ VERIFIED
- [x] Can set parent when creating page - Added parentId Select in new/page.tsx
- [x] Sidebar shows nested tree structure - `page-tree.tsx` recursive component
- [x] Expanding parent shows children - PageItem with expandable children
- [x] Breadcrumbs show full path - `breadcrumbs.tsx` + `pages.getAncestors`
- [x] Archiving parent archives children - `convex/pages.ts:373-387`

### 5. Real-Time Collaboration ✅ VERIFIED
- [x] Presence heartbeat sends every 5s - `use-presence.ts:31-33` interval
- [x] Other viewers appear in ActiveViewers - `active-viewers.tsx` avatar stack
- [x] External content changes show toast - `[slug]/page.tsx:62-80`
- [x] Warning banner appears for conflicts - `[slug]/page.tsx:144-152`
- [x] "Recargar" button loads new content - Toast action calls setContent
- [x] Leaving page removes presence - `use-presence.ts:36-43` cleanup + leave mutation

### 6. Workspace Membership ✅ VERIFIED
- [x] Owner can invite members - `workspaces.ts:289-376` inviteUser mutation
- [x] Editor can create/edit pages - `pages.ts:184-186` role check
- [x] Viewer can only view pages - canEdit=false passed to editor
- [x] Non-members cannot access workspace - `workspaces.ts:64-66` returns null
- [x] Pending invitations work for new users - `invitations` table + token system

### 7. Search ✅ VERIFIED
- [x] Cmd+K opens search dialog - `search-command.tsx` cmdk component
- [x] Typing searches page content - `convex/search.ts` searchIndex queries
- [x] Results show matching pages - Search results with title/icon
- [x] Selecting result navigates to page - onClick navigates to slug

---

## Code Audit Summary

### Files Verified
| Component | File | Status |
|-----------|------|--------|
| Page Creation | `app/(main)/[workspaceSlug]/new/page.tsx` | ✅ Fixed - added parent selector |
| Page Editing | `app/(main)/[workspaceSlug]/[slug]/page.tsx` | ✅ Working |
| Editor | `components/editor/tiptap-editor.tsx` | ✅ Working with forwardRef |
| Wikilinks | `components/editor/wikilink-extension.ts` | ✅ Working |
| Page Tree | `components/sidebar/page-tree.tsx` | ✅ Working |
| Breadcrumbs | `components/page/breadcrumbs.tsx` | ✅ Working |
| Presence | `hooks/use-presence.ts` + `convex/presence.ts` | ✅ Working |
| Active Viewers | `components/page/active-viewers.tsx` | ✅ Working |
| Workspaces | `convex/workspaces.ts` | ✅ Working |
| Pages Backend | `convex/pages.ts` | ✅ Working |
| Schema | `convex/schema.ts` | ✅ All indexes present |

### Issues Found & Fixed
1. **Missing parent page selector** in new page form - FIXED by adding Select component
2. **Duplicate comment lines** in syncWikiLinks - Cosmetic, no functional issue

### Potential Edge Cases to Monitor
1. **Wikilink to self** - Should work but creates self-referential link
2. **Deep nesting** - No limit on page hierarchy depth
3. **Concurrent edits** - Last-write-wins, may lose intermediate edits
4. **Large page lists** - Parent selector shows all pages (could be slow with 100+ pages)

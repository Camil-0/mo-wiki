# CoinEstate Wiki - Implementation Plan

## Overview
Build a Notion-like internal wiki for CoinEstate (real estate tokenization startup) with:
- Multi-workspace support (each org can have separate wikis)
- TipTap rich text editor with `[[wikilinks]]`
- Hierarchical page organization with sidebar navigation
- AI chat assistant with RAG (using OpenRouter/Llama)
- Pre-built templates (Decision Log, Competitor Analysis, SWOT)
- Full-text search with Cmd+K command palette
- **Real-time collaborative editing** (NEW)

**Stack**: Next.js 16 + Convex + Clerk + TipTap + Vercel AI SDK + OpenRouter

## Environment Variables Required
```env
# Convex (already set)
CONVEX_DEPLOYMENT=dev:quirky-puma-993
NEXT_PUBLIC_CONVEX_URL=https://quirky-puma-993.convex.cloud

# Clerk (already set)
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
CLERK_SECRET_KEY=sk_test_...

# AI (already set)
OPENROUTER_API_KEY=sk-or-v1-...
AI_MODEL=meta-llama/llama-3.3-70b-instruct

# App URL
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

---

## Completed Phases

### Phase 1: Foundation (Files 1-12) - COMPLETED
- [x] **1. lib/utils.ts**: `cn()` helper
- [x] **2. convex/schema.ts**: All tables with indexes
- [x] **3. convex/auth.config.ts**: Clerk JWT config
- [x] **4. middleware.ts**: Route protection (Clerk middleware)
- [x] **5. components/providers.tsx**: Convex + Clerk + Theme providers
- [x] **6. app/layout.tsx**: Root layout with providers & Toaster
- [x] **7. convex/workspaces.ts**: Workspace CRUD + members logic
- [x] **8. convex/pages.ts**: Page CRUD with wikilink sync
- [x] **9. lib/wikilink-parser.ts**: `extractWikiLinks()` function
- [x] **10-11. Auth pages**: Clerk Sign-in/Sign-up UI
- [x] **12. app/(main)/page.tsx**: Workspace selector home

### Phase 2: Workspace + Editor (Files 13-24) - COMPLETED
- [x] TipTap editor with wikilink extension
- [x] Auto-save with debounce (1.5s)
- [x] Workspace-scoped routing
- [x] Page create/edit views

### Phase 3: Sidebar & Navigation (Files 25-34) - COMPLETED
- [x] Hierarchical page tree
- [x] Cmd+K command palette
- [x] Full-text search
- [x] Workspace switcher

### Phase 4: Templates (Files 35-42) - COMPLETED
- [x] Template CRUD + 3 seeded templates
- [x] Template selector modal
- [x] Workspace settings page
- [x] Member manager component

### Phase 5: AI Chat (Files 43-50) - COMPLETED
- [x] AI chat panel with streaming
- [x] RAG context from workspace pages
- [x] Message history display

### Phase 6: Polish (Files 51-55) - COMPLETED
- [x] Loading skeletons
- [x] Responsive design
- [x] Reusable shared components

---

## Code Audit Findings

### Critical Issues
1. **Next.js 16 Middleware Deprecation**: `middleware.ts` uses deprecated pattern. Need to migrate to `proxy` convention.
2. **Clerk JWT Template Required**: User must manually create "convex" JWT template in Clerk Dashboard for auth to work.

### Working Features
- [x] User authentication (Clerk + Convex)
- [x] Workspace creation and management
- [x] Page CRUD operations
- [x] Wikilinks detection and auto-creation
- [x] Full-text search (Cmd+K)
- [x] AI chat with RAG context
- [x] Member invitation (by email/ID)
- [x] Template-based page creation
- [x] Auto-save with debounce
- [x] Responsive sidebar with mobile drawer
- [x] TipTap editor with SSR fix (`immediatelyRender: false`)

### Schema Tables
- `workspaces` - Multi-workspace support
- `workspaceMembers` - Role-based access (owner/editor/viewer)
- `users` - Clerk user sync for email lookup
- `invitations` - Pending email invitations
- `pages` - Wiki pages with hierarchical structure
- `links` - Wikilink relationships
- `templates` - Page templates
- `aiChats` - AI conversation history

---

## Phase 7: Real-Time Collaborative Editing - COMPLETED

### Goal
Enable multiple users to see each other's edits in real-time using Convex subscriptions. No need for complex CRDT or multiple cursors - just last-write-wins with presence awareness.

### Completed Tasks
- [x] Add `presence` table to schema with `by_page` and `by_user_page` indexes
- [x] Create `convex/presence.ts` with:
  - `heartbeat(pageId)` - Called every 5s while viewing
  - `leave(pageId)` - Called on unmount/beforeunload
  - `getViewers(pageId)` - Returns active viewers (30s timeout)
  - `getAllViewers(pageId)` - Includes current user
  - `cleanup()` - Removes stale presence records
- [x] Create `hooks/use-presence.ts` hook with:
  - 5s heartbeat interval
  - Visibility change handling
  - beforeunload cleanup
- [x] Create `components/page/active-viewers.tsx` component:
  - Avatar stack with tooltips
  - Shows "+N" for overflow
  - "X personas viendo" text
- [x] Create `components/ui/tooltip.tsx` (Radix UI tooltip)
- [x] Update `[slug]/page.tsx` to:
  - Use presence hook
  - Detect external content changes
  - Show toast notification on external updates
  - Display warning banner for conflicts
- [x] Update `tiptap-editor.tsx` with forwardRef:
  - Expose `setContent()` and `getContent()` methods
  - Allow parent to reload content on external changes

---

## Phase 8: Quality of Life Improvements

### 8.1 Keyboard Shortcuts Panel - COMPLETED
- [x] Create `components/shared/shortcuts-dialog.tsx`
- [x] List all available shortcuts (Cmd+K, Cmd+S, formatting, blocks)
- [x] Add "Ctrl+?" shortcut to toggle panel
- [x] Add to workspace layout

### 8.2 Improve Member Invitation UX
- [ ] Show user avatars in member list
- [ ] Add role selector dropdown (not just editor/viewer)
- [ ] Show pending invitations separately
- [ ] Add "Copy invite link" functionality
- [ ] Better error messages for failed invitations

### 8.3 Page Management Improvements
- [x] Add parent page selector to new page form (FIXED)
- [ ] Add delete confirmation dialog with page title input
- [ ] Add "Duplicate page" action
- [ ] Add "Move to..." action for changing parent
- [ ] Show page icon in breadcrumbs
- [ ] Add "Starred/Favorite" pages feature

### 8.4 Breadcrumb Navigation - COMPLETED
- [x] Create `components/page/breadcrumbs.tsx`
- [x] Add `pages.getAncestors` query in `convex/pages.ts`
- [x] Show workspace > parent pages > current page
- [x] Clickable links to navigate up hierarchy
- [x] Add to page view header

### 8.5 Editor Enhancements
- [ ] Add slash command menu (/) for block insertion
- [ ] Add image upload support (Convex file storage)
- [ ] Add code block syntax highlighting (lowlight installed)
- [ ] Add table support
- [ ] Add callout/admonition blocks

### 8.6 Search Improvements
- [ ] Add recent searches history
- [ ] Add search filters (by tag, by date)
- [ ] Show content snippets in results
- [ ] Highlight matched terms

### 8.7 Performance Optimizations
- [ ] Add React.memo to heavy components
- [ ] Implement pagination for page list (>50 pages)
- [ ] Add infinite scroll to search results
- [ ] Lazy load AI chat panel

### 8.8 Accessibility
- [ ] Add proper ARIA labels
- [ ] Ensure keyboard navigation works everywhere
- [ ] Add skip links
- [ ] Test with screen reader

---

## Key Implementation Patterns

### TipTap Wikilink Extension
- **Type**: Custom inline atomic Node
- **Detection**: `[[text]]` via input rule
- **Styling**:
    - Existing: `bg-primary/15` (solid amber)
    - Non-existent: `underline decoration-dashed`

### Auto-save Strategy
- **Debounce**: 1.5 seconds
- **Visuals**: Cloud icon / Spinner / Checkmark
- **Shortcut**: Cmd+S for immediate save

### Real-Time Strategy (NEW)
- **Content**: Convex reactive queries (automatic)
- **Presence**: 5s heartbeat, 30s timeout
- **Conflict**: Last-write-wins (simple approach)
- **Notification**: Toast when external changes detected

### AI Chat RAG Flow
1. User sends message -> `/api/ai-chat`
2. Search Convex for top 5 relevant pages
3. Build context (Title + Content)
4. Stream with OpenRouter (Llama 70B)
5. Save history to `aiChats` table

### URL Structure
- `/` -> Workspace selector
- `/new-workspace` -> Create workspace
- `/[workspaceSlug]/` -> Dashboard
- `/[workspaceSlug]/[slug]` -> Page view/edit
- `/[workspaceSlug]/new` -> New page
- `/[workspaceSlug]/search` -> Search
- `/[workspaceSlug]/settings` -> Settings

---

## Setup Instructions

### 1. Clone and Install
```bash
git clone <repo>
cd coinestate-wiki
pnpm install
```

### 2. Environment Variables
Copy `.env.example` to `.env.local` and fill in:
- Convex deployment URL
- Clerk keys
- OpenRouter API key

### 3. Clerk JWT Template (REQUIRED)
1. Go to Clerk Dashboard -> JWT Templates
2. Create template named "convex"
3. Use Convex's recommended template settings

### 4. Run Development
```bash
# Terminal 1: Convex dev server
npx convex dev

# Terminal 2: Next.js dev server
pnpm dev
```

---

## File Structure
```
app/
├── (auth)/sign-in, sign-up
├── (main)/
│   ├── page.tsx (workspace selector)
│   ├── new-workspace/
│   └── [workspaceSlug]/
│       ├── page.tsx (dashboard)
│       ├── [slug]/page.tsx (page view)
│       ├── new/page.tsx
│       ├── search/page.tsx
│       └── settings/page.tsx
├── api/ai-chat/route.ts
└── layout.tsx

components/
├── ai/ (chat panel, messages)
├── editor/ (tiptap, wikilink, toolbar)
├── page/ (header, backlinks, metadata)
├── shared/ (reusable components)
├── sidebar/ (tree, search, switcher)
├── templates/ (selector, form)
├── workspace/ (card, member-manager)
└── ui/ (shadcn components)

convex/
├── schema.ts
├── pages.ts
├── workspaces.ts
├── search.ts
├── templates.ts
├── users.ts
└── presence.ts (NEW)

hooks/
├── use-debounce.ts
├── use-local-storage.ts
└── use-presence.ts (NEW)
```

---

## Priority Order for Next Development

### Completed
1. ~~Add real-time presence (Phase 7)~~ ✅
2. ~~Add breadcrumb navigation (Phase 8.4)~~ ✅
3. ~~Add keyboard shortcuts dialog (Phase 8.1)~~ ✅

### Medium Priority (Next)
4. Improve member invitation UX (Phase 8.2)
5. Add delete confirmation (Phase 8.3)
6. Add slash command menu (Phase 8.5)

### Lower Priority
7. Search improvements (Phase 8.6)
8. Performance optimizations (Phase 8.7)
9. Accessibility improvements (Phase 8.8)

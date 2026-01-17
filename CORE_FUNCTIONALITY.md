# Función 1: Creación Automática de Páginas via Wikilinks

## Descripción
Si un usuario crea un wikilink a una página que no existe (ej: `[[Nueva Estrategia]]`), el sistema debe crear automáticamente esa página en el workspace.

## Métodos de Implementación
- **Archivo modificado**: `convex/pages.ts`
- **Función**: `syncWikiLinks` (helper) y `update` (mutación).
- **Lógica**:
  1. Al guardar una página, se extraen los wikilinks.
  2. Para cada link, se busca si existe la página destino por slug.
  3. Si no existe, se crea un registro en la tabla `pages` con:
     - `title`: texto del link
     - `slug`: generado del título
     - `content`: vacío
     - `createdBy`: usuario actual

## Dependencias
- `slugify` para generar clean URLs.
- Acceso a `ctx.db` y `ctx.auth` (o `member.userId`).

---

# Función 2: Invitar Miembros al Workspace

## Descripción
El usuario propietario debe poder invitar a otros usuarios a su workspace mediante su Clerk ID.

## Métodos de Implementación
- **Componente**: `MemberManager` (`components/workspace/member-manager.tsx`)
- **Backend**: `convex/workspaces.ts` (`addMember`)
- **UI**:
  - Formulario en `/settings` para ingresar ID.
  - Lista de miembros actuales con opción de eliminar (si no es owner).
  - Toast de confirmación/error.

## Dependencias
- `convex/workspaces.ts` mutaciones.
- `sonner` para notificaciones.

---

# Función 3: Búsqueda Global (Cmd+K)

## Descripción
El usuario puede abrir una paleta de comandos con `Cmd+K` o `Ctrl+K` para buscar cualquier página del workspace.

## Métodos de Implementación
- **Componente**: `SearchCommand` (`components/sidebar/search-command.tsx`)
- **Componente UI**: `CommandDialog` (`components/ui/command.tsx`) - **FIXED CRASH**
- **Lógica**:
  - `useQuery(api.search.quickSearch)` con debounce.
  - Navegación al seleccionar.
  - Acceso directo a "Nueva página".

## Dependencias
- `cmdk` (vía shadcn/ui).
- `useDebounce`.

---

# Función 4: Árbol de Navegación (Sidebar)

## Descripción
Sidebar que muestra todas las páginas en una estructura jerárquica colapsable.

## Métodos de Implementación
- **Componentes**: `PageTree` (recursivo) y `PageItem`.
- **Backend**: `listByParent` query.
- **Estado**: Expansión local persistente (opcionalmente) o en memoria.

## Dependencias
- `convex/pages.ts`: `listByParent`.

---

# Función 5: Chat con AI (RAG)

## Descripción
Panel lateral donde el usuario puede preguntar sobre el contenido de la wiki.

## Métodos de Implementación
- **Componente**: `AIChatPanel`.
- **Endpoint**: `/api/ai-chat`.
- **Lógica**:
  1. Embeddings/Search de la pregunta en Convex.
  2. Recuperación de contexto.
  3. Prompt a OpenRouter Llama 3.
  4. Streaming de respuesta.
- **UI**: Muestra fuentes utilizadas (`ContextSources`).

## Dependencias
- Vercel AI SDK.
- OpenRouter API.

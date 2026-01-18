import { v } from "convex/values"
import { query, mutation } from "./_generated/server"

// Get all templates (global + workspace-specific)
export const list = query({
  args: { workspaceId: v.optional(v.id("workspaces")) },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity()
    if (!identity) {
      return []
    }

    // Get global templates
    const globalTemplates = await ctx.db
      .query("templates")
      .withIndex("by_workspace", (q) => q.eq("workspaceId", undefined))
      .collect()

    // Get workspace templates if workspaceId provided
    let workspaceTemplates: typeof globalTemplates = []
    if (args.workspaceId) {
      workspaceTemplates = await ctx.db
        .query("templates")
        .withIndex("by_workspace", (q) => q.eq("workspaceId", args.workspaceId))
        .collect()
    }

    return [...globalTemplates, ...workspaceTemplates].sort(
      (a, b) => a.order - b.order
    )
  },
})

// Get templates by category
export const listByCategory = query({
  args: { category: v.string(), workspaceId: v.optional(v.id("workspaces")) },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity()
    if (!identity) {
      return []
    }

    const templates = await ctx.db
      .query("templates")
      .withIndex("by_category", (q) => q.eq("category", args.category))
      .collect()

    // Filter by workspace (global or specific workspace)
    return templates.filter(
      (t) => !t.workspaceId || t.workspaceId === args.workspaceId
    )
  },
})

// Get a single template
export const get = query({
  args: { templateId: v.id("templates") },
  handler: async (ctx, args) => {
    // Require authentication
    const identity = await ctx.auth.getUserIdentity()
    if (!identity) {
      throw new Error("Unauthorized")
    }

    const template = await ctx.db.get(args.templateId)
    if (!template) {
      return null
    }

    // If it's a workspace-specific template, verify user has access
    if (template.workspaceId) {
      const workspaceId = template.workspaceId // TypeScript now knows this is not undefined
      const member = await ctx.db
        .query("workspaceMembers")
        .withIndex("by_workspace_user", (q) =>
          q.eq("workspaceId", workspaceId).eq("userId", identity.subject)
        )
        .first()

      if (!member) {
        throw new Error("Access denied to workspace template")
      }
    }

    return template
  },
})

// Seed default templates (requires authentication)
export const seed = mutation({
  handler: async (ctx) => {
    // Require authentication
    const identity = await ctx.auth.getUserIdentity()
    if (!identity) {
      throw new Error("Unauthorized - authentication required to seed templates")
    }

    // Check if templates already exist
    const existing = await ctx.db.query("templates").collect()
    if (existing.length > 0) {
      throw new Error("Templates already seeded")
    }

    const templates = [
      {
        workspaceId: undefined,
        name: "Decision Log",
        description: "Documenta decisiones importantes del equipo",
        icon: "⚖️",
        category: "Decisiones",
        order: 1,
        frontmatterSchema: {
          fields: [
            {
              name: "fecha",
              type: "date",
              label: "Fecha de decisión",
              required: true,
            },
            {
              name: "tipo",
              type: "select",
              label: "Tipo",
              required: true,
              options: ["pricing", "producto", "legal", "estrategia", "ops"],
            },
            {
              name: "stakeholders",
              type: "multiselect",
              label: "Stakeholders",
              required: true,
              options: ["Juan", "María", "Carlos", "Ana", "Pedro"],
            },
            {
              name: "status",
              type: "select",
              label: "Status",
              required: true,
              options: [
                "propuesta",
                "en-revisión",
                "aprobada",
                "implementada",
                "descartada",
              ],
            },
            {
              name: "impacto",
              type: "select",
              label: "Nivel de impacto",
              required: false,
              options: ["alto", "medio", "bajo"],
            },
          ],
        },
        contentTemplate: JSON.stringify({
          type: "doc",
          content: [
            {
              type: "heading",
              attrs: { level: 2 },
              content: [{ type: "text", text: "Contexto" }],
            },
            {
              type: "paragraph",
              content: [
                {
                  type: "text",
                  text: "¿Por qué estamos tomando esta decisión? ¿Qué problema resuelve?",
                },
              ],
            },
            {
              type: "heading",
              attrs: { level: 2 },
              content: [{ type: "text", text: "Decisión" }],
            },
            {
              type: "paragraph",
              content: [
                { type: "text", text: "¿Qué decidimos exactamente?" },
              ],
            },
            {
              type: "heading",
              attrs: { level: 2 },
              content: [{ type: "text", text: "Alternativas consideradas" }],
            },
            {
              type: "bulletList",
              content: [
                {
                  type: "listItem",
                  content: [
                    {
                      type: "paragraph",
                      content: [{ type: "text", text: "Opción A: ..." }],
                    },
                  ],
                },
                {
                  type: "listItem",
                  content: [
                    {
                      type: "paragraph",
                      content: [{ type: "text", text: "Opción B: ..." }],
                    },
                  ],
                },
              ],
            },
            {
              type: "heading",
              attrs: { level: 2 },
              content: [{ type: "text", text: "Siguientes pasos" }],
            },
            {
              type: "bulletList",
              content: [
                {
                  type: "listItem",
                  content: [
                    {
                      type: "paragraph",
                      content: [{ type: "text", text: "Acción 1" }],
                    },
                  ],
                },
                {
                  type: "listItem",
                  content: [
                    {
                      type: "paragraph",
                      content: [{ type: "text", text: "Acción 2" }],
                    },
                  ],
                },
              ],
            },
          ],
        }),
      },
      {
        workspaceId: undefined,
        name: "Análisis de Competidor",
        description: "Analiza competidores y su posicionamiento",
        icon: "🎯",
        category: "Análisis",
        order: 2,
        frontmatterSchema: {
          fields: [
            {
              name: "competidor",
              type: "text",
              label: "Nombre del competidor",
              required: true,
            },
            {
              name: "fecha_analisis",
              type: "date",
              label: "Fecha de análisis",
              required: true,
            },
            {
              name: "categoria",
              type: "select",
              label: "Categoría",
              required: true,
              options: ["directo", "indirecto", "referente"],
            },
          ],
        },
        contentTemplate: JSON.stringify({
          type: "doc",
          content: [
            {
              type: "heading",
              attrs: { level: 2 },
              content: [{ type: "text", text: "Overview" }],
            },
            {
              type: "paragraph",
              content: [
                {
                  type: "text",
                  text: "Descripción breve del competidor y su propuesta de valor.",
                },
              ],
            },
            {
              type: "heading",
              attrs: { level: 2 },
              content: [{ type: "text", text: "Modelo de negocio" }],
            },
            {
              type: "paragraph",
              content: [
                {
                  type: "text",
                  text: "¿Cómo generan ingresos? ¿Cuál es su estructura de costos?",
                },
              ],
            },
            {
              type: "heading",
              attrs: { level: 2 },
              content: [{ type: "text", text: "Fortalezas" }],
            },
            {
              type: "bulletList",
              content: [
                {
                  type: "listItem",
                  content: [
                    {
                      type: "paragraph",
                      content: [{ type: "text", text: "..." }],
                    },
                  ],
                },
              ],
            },
            {
              type: "heading",
              attrs: { level: 2 },
              content: [{ type: "text", text: "Debilidades" }],
            },
            {
              type: "bulletList",
              content: [
                {
                  type: "listItem",
                  content: [
                    {
                      type: "paragraph",
                      content: [{ type: "text", text: "..." }],
                    },
                  ],
                },
              ],
            },
            {
              type: "heading",
              attrs: { level: 2 },
              content: [{ type: "text", text: "Diferenciadores vs CoinEstate" }],
            },
            {
              type: "paragraph",
              content: [
                {
                  type: "text",
                  text: "¿Qué hacemos nosotros que ellos no? ¿Y viceversa?",
                },
              ],
            },
          ],
        }),
      },
      {
        workspaceId: undefined,
        name: "Análisis DOFA",
        description: "Debilidades, Oportunidades, Fortalezas y Amenazas",
        icon: "📊",
        category: "Análisis",
        order: 3,
        frontmatterSchema: {
          fields: [
            {
              name: "tema",
              type: "text",
              label: "Tema del análisis",
              required: true,
            },
            {
              name: "fecha",
              type: "date",
              label: "Fecha",
              required: true,
            },
            {
              name: "alcance",
              type: "select",
              label: "Alcance",
              required: true,
              options: ["producto", "empresa", "feature", "mercado"],
            },
          ],
        },
        contentTemplate: JSON.stringify({
          type: "doc",
          content: [
            {
              type: "heading",
              attrs: { level: 2 },
              content: [{ type: "text", text: "Debilidades" }],
            },
            {
              type: "paragraph",
              content: [
                {
                  type: "text",
                  text: "Factores internos negativos que están bajo nuestro control.",
                },
              ],
            },
            {
              type: "bulletList",
              content: [
                {
                  type: "listItem",
                  content: [
                    {
                      type: "paragraph",
                      content: [{ type: "text", text: "..." }],
                    },
                  ],
                },
              ],
            },
            {
              type: "heading",
              attrs: { level: 2 },
              content: [{ type: "text", text: "Oportunidades" }],
            },
            {
              type: "paragraph",
              content: [
                {
                  type: "text",
                  text: "Factores externos positivos que podemos aprovechar.",
                },
              ],
            },
            {
              type: "bulletList",
              content: [
                {
                  type: "listItem",
                  content: [
                    {
                      type: "paragraph",
                      content: [{ type: "text", text: "..." }],
                    },
                  ],
                },
              ],
            },
            {
              type: "heading",
              attrs: { level: 2 },
              content: [{ type: "text", text: "Fortalezas" }],
            },
            {
              type: "paragraph",
              content: [
                {
                  type: "text",
                  text: "Factores internos positivos que nos dan ventaja.",
                },
              ],
            },
            {
              type: "bulletList",
              content: [
                {
                  type: "listItem",
                  content: [
                    {
                      type: "paragraph",
                      content: [{ type: "text", text: "..." }],
                    },
                  ],
                },
              ],
            },
            {
              type: "heading",
              attrs: { level: 2 },
              content: [{ type: "text", text: "Amenazas" }],
            },
            {
              type: "paragraph",
              content: [
                {
                  type: "text",
                  text: "Factores externos negativos que pueden afectarnos.",
                },
              ],
            },
            {
              type: "bulletList",
              content: [
                {
                  type: "listItem",
                  content: [
                    {
                      type: "paragraph",
                      content: [{ type: "text", text: "..." }],
                    },
                  ],
                },
              ],
            },
            {
              type: "heading",
              attrs: { level: 2 },
              content: [{ type: "text", text: "Conclusiones y próximos pasos" }],
            },
            {
              type: "bulletList",
              content: [
                {
                  type: "listItem",
                  content: [
                    {
                      type: "paragraph",
                      content: [{ type: "text", text: "..." }],
                    },
                  ],
                },
              ],
            },
          ],
        }),
      },
    ]

    for (const template of templates) {
      await ctx.db.insert("templates", template as any)
    }

    return { success: true, count: templates.length }
  },
})

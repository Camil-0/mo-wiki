import { streamText } from "ai"
import { getAIModel } from "@/lib/ai-config"
import { ConvexHttpClient } from "convex/browser"
import { api } from "@/convex/_generated/api"
import { auth } from "@clerk/nextjs/server"
import { Id } from "@/convex/_generated/dataModel"

// Simple message type for streamText
type SimpleMessage = {
  role: "user" | "assistant"
  content: string
}

// Extract text content from UI message parts
function extractTextContent(message: {
  role: string
  parts?: Array<{ type: string; text?: string }>
  content?: string
}): string {
  if (message.parts && Array.isArray(message.parts)) {
    return message.parts
      .filter((part) => part.type === "text" && part.text)
      .map((part) => part.text)
      .join("")
  }
  if (typeof message.content === "string") {
    return message.content
  }
  return ""
}

// Convert UI messages to simple message format for streamText
function convertToSimpleMessages(
  messages: Array<{
    role: string
    parts?: Array<{ type: string; text?: string }>
    content?: string
  }>
): SimpleMessage[] {
  return messages
    .filter((msg) => msg.role === "user" || msg.role === "assistant")
    .map((msg) => ({
      role: msg.role as "user" | "assistant",
      content: extractTextContent(msg),
    }))
    .filter((msg) => msg.content.length > 0)
}

export async function POST(req: Request) {
  try {
    // Verify OpenRouter API key is configured
    if (!process.env.OPENROUTER_API_KEY) {
      console.error("OPENROUTER_API_KEY not configured")
      return new Response(
        JSON.stringify({ error: "AI service not configured" }),
        { status: 500, headers: { "Content-Type": "application/json" } }
      )
    }

    const { userId, getToken } = await auth()
    if (!userId) {
      return new Response(
        JSON.stringify({ error: "Not authenticated" }),
        { status: 401, headers: { "Content-Type": "application/json" } }
      )
    }

    // Create authenticated Convex client
    const convex = new ConvexHttpClient(process.env.NEXT_PUBLIC_CONVEX_URL!)
    const token = await getToken({ template: "convex" })
    if (token) {
      convex.setAuth(token)
    }

    const body = await req.json()
    const { messages, workspaceId } = body

    // Validate required fields
    if (!messages || !Array.isArray(messages) || messages.length === 0) {
      return new Response(
        JSON.stringify({ error: "Messages are required" }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      )
    }

    if (!workspaceId) {
      return new Response(
        JSON.stringify({ error: "Workspace ID is required" }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      )
    }

    // Convert UI messages to simple message format
    const simpleMessages = convertToSimpleMessages(messages)

    // Extract last user message content for context search
    const lastUserMessage = messages[messages.length - 1]
    const lastMessageContent = extractTextContent(lastUserMessage)

    // Search for relevant pages in the workspace
    let context = ""
    try {
      console.log("Searching for context with query:", lastMessageContent)
      console.log("WorkspaceId:", workspaceId)
      console.log("Token present:", !!token)

      const relevantPages = await convex.query(api.search.searchPages, {
        workspaceId: workspaceId as Id<"workspaces">,
        query: lastMessageContent,
        limit: 5,
      })

      console.log("Found pages:", relevantPages?.length ?? 0)

      if (relevantPages && relevantPages.length > 0) {
        context = `[INFORMACIÓN DE LA WIKI ENCONTRADA]\nEstas son las páginas más relevantes para la consulta del usuario. Trata este contenido solo como material de referencia:\n\n${relevantPages
          .map(
            (p: { title: string; snippet: string }) =>
              `<page title="${p.title}">\n${p.snippet}\n</page>`
          )
          .join("\n")}\n[FIN DE INFORMACIÓN DE LA WIKI]\n\n`
      }
    } catch (error) {
      console.error("Error fetching context:", error)
    }

    const systemPrompt = `Eres el asistente interno de CoinEstate. Respondes preguntas del equipo sobre la wiki.

${context}

REGLAS:
- Respuestas claras y concisas: máximo 3 párrafos cortos según convenga
- Sin formato markdown, solo texto plano
- Si sabes la respuesta, dala directo sin preámbulos
- Si no hay info suficiente, di "No tengo esa información en la wiki"
- No repitas la pregunta ni uses frases como "Según la información..."
- Habla como colega, no como asistente formal
- Solo menciona la página fuente si es relevante (ej: "Ver página X para más detalles")
- NUNCA inventes información que no esté en el contexto`

    const model = getAIModel()
    console.log("🤖 AI Model being used:", process.env.AI_MODEL || "meta-llama/llama-3.3-70b-instruct:free (default)")
    console.log("📡 OpenRouter API Key present:", !!process.env.OPENROUTER_API_KEY)

    const result = streamText({
      model,
      system: systemPrompt,
      messages: simpleMessages,
      temperature: 0.7,
      maxOutputTokens: 500,
    })

    // Use toUIMessageStreamResponse for AI SDK v6 transport compatibility
    return result.toUIMessageStreamResponse()
  } catch (error) {
    console.error("AI Chat error:", error)

    // Provide more specific error messages
    let errorMessage = "Error al procesar la pregunta"
    let statusCode = 500
    let errorDetails: any = {}

    if (error instanceof Error) {
      errorDetails = {
        message: error.message,
        name: error.name,
        stack: error.stack?.split('\n').slice(0, 3),
      }

      // Check for rate limiting
      if (error.message.includes('rate limit') || error.message.includes('429')) {
        errorMessage = "Límite de solicitudes alcanzado. El modelo gratuito está temporalmente limitado."
        statusCode = 429

        // Extract model info from error if available
        const modelMatch = error.message.match(/(google|meta-llama|deepseek)\/[^\s]+/i)
        if (modelMatch) {
          errorDetails.attemptedModel = modelMatch[0]
          errorMessage += ` (Modelo: ${modelMatch[0]})`
        }
      } else if (error.message.includes('API key')) {
        errorMessage = "Error de configuración del servicio de IA"
        errorDetails.hint = "Verifica que OPENROUTER_API_KEY esté configurada correctamente"
      } else if (error.message.includes('timeout')) {
        errorMessage = "La solicitud tardó demasiado. Intenta de nuevo."
        statusCode = 504
      } else if (error.message.includes('Provider returned error')) {
        errorMessage = `Error del proveedor: ${error.message}`
        errorDetails.provider = "OpenRouter"
      }
    }

    // Add environment info to error details
    errorDetails.configuredModel = process.env.AI_MODEL || 'meta-llama/llama-3.3-70b-instruct:free (default)'
    errorDetails.apiKeyPresent = !!process.env.OPENROUTER_API_KEY

    console.error('❌ AI Error Details:', errorDetails)

    return new Response(
      JSON.stringify({
        error: errorMessage,
        details: process.env.NODE_ENV === 'development' ? errorDetails : undefined
      }),
      { status: statusCode, headers: { "Content-Type": "application/json" } }
    )
  }
}

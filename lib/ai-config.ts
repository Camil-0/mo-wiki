// lib/ai-config.ts
import { createOpenAI } from '@ai-sdk/openai';

// Configurar OpenRouter usando el provider de OpenAI
const openrouter = createOpenAI({
  apiKey: process.env.OPENROUTER_API_KEY || '',
  baseURL: 'https://openrouter.ai/api/v1',
  // Custom fetch to force string content (fixes OpenRouter/Gemini array vs string issue)
  fetch: async (url, options) => {
    if (options?.body && typeof options.body === 'string') {
      try {
        const bodyWrapper = JSON.parse(options.body);
        if (bodyWrapper.messages && Array.isArray(bodyWrapper.messages)) {
          // Flatten content arrays to strings
          bodyWrapper.messages = bodyWrapper.messages.map((msg: any) => {
            if (Array.isArray(msg.content)) {
              const textContent = msg.content
                .filter((part: any) => part.type === 'text')
                .map((part: any) => part.text)
                .join('');
              return { ...msg, content: textContent };
            }
            return msg;
          });

          return fetch(url, {
            ...options,
            body: JSON.stringify(bodyWrapper),
          });
        }
      } catch (e) {
        // Fallback to original request if parsing fails
        console.warn('Error patching OpenRouter request:', e);
      }
    }
    return fetch(url, options);
  },
});

// Modelos recomendados
export const AI_MODELS = {
  // GRATIS - Gemini 2.0 Flash (recomendado para empezar)
  'gemini-flash-free': 'google/gemini-2.0-flash-exp:free',

  // GRATIS - Llama 3.3 70B (muy buena calidad)
  'llama-70b-free': 'meta-llama/llama-3.3-70b-instruct:free',

  // GRATIS - DeepSeek V3 (excelente para razonamiento)
  'deepseek-free': 'deepseek/deepseek-chat-v3-0324:free',

  // De pago - mejor calidad
  'llama-70b': 'meta-llama/llama-3.3-70b-instruct',
  'gemini-flash': 'google/gemini-flash-1.5',
  'claude-sonnet': 'anthropic/claude-3.5-sonnet',
};

// Obtener modelo configurado
export function getAIModel() {
  const apiKey = process.env.OPENROUTER_API_KEY;

  if (!apiKey) {
    throw new Error('OPENROUTER_API_KEY no configurada en .env.local');
  }

  // Usar modelo de .env o default (llama-70b-free es generalmente más estable que gemini-flash-free)
  const modelName = process.env.AI_MODEL || AI_MODELS['llama-70b-free'];

  return openrouter(modelName);
}

// Helper para info del modelo actual
export function getCurrentAIInfo(): {
  model: string;
  provider: string;
} {
  const modelName = process.env.AI_MODEL || AI_MODELS['llama-70b-free'];

  return {
    model: modelName,
    provider: 'OpenRouter',
  };
}
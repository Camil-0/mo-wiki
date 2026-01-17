// lib/ai-config.ts
import { createOpenAI } from '@ai-sdk/openai';

// Configurar OpenRouter usando el provider de OpenAI
const openrouter = createOpenAI({
  apiKey: process.env.OPENROUTER_API_KEY || '',
  baseURL: 'https://openrouter.ai/api/v1',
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

  // Usar modelo de .env o default (modelo gratuito por defecto)
  const modelName = process.env.AI_MODEL || AI_MODELS['gemini-flash-free'];

  return openrouter(modelName);
}

// Helper para info del modelo actual
export function getCurrentAIInfo(): {
  model: string;
  provider: string;
} {
  const modelName = process.env.AI_MODEL || AI_MODELS['llama-70b'];
  
  return {
    model: modelName,
    provider: 'OpenRouter',
  };
}
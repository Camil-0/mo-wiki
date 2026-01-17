// lib/ai-config.ts
import { createOpenRouter } from '@openrouter/ai-sdk-provider';

// Crear proveedor de OpenRouter
const openrouter = createOpenRouter({
  apiKey: process.env.OPENROUTER_API_KEY || '',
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

  // Debug: show current AI_MODEL value
  const envModel = process.env.AI_MODEL;
  const defaultModel = AI_MODELS['llama-70b-free'];
  const modelName = envModel || defaultModel;

  console.log('🔧 AI Config Debug:', {
    AI_MODEL_ENV: envModel,
    DEFAULT_MODEL: defaultModel,
    SELECTED_MODEL: modelName,
  });

  return openrouter.chat(modelName);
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
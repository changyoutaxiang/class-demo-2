export const AI_CONFIG = {
  model: {
    primary: "google/gemini-2.5-flash-preview-09-2025",
    fallback: "openai/gpt-5-mini",
    fast: "google/gemini-2.5-flash-preview-09-2025",
  },

  temperature: {
    understanding: 0.3,
    quality_analysis: 0.3,
    question_generation: 0.7,
    structure_generation: 0.5,
    quick_adjustment: 0.5,
    default: 0.5,
  },

  maxTokens: {
    default: 4000,
    structure_generation: 6000,
    quick_adjustment: 2000,
  },

  timeout: {
    default: 30000,
    structure_generation: 60000,
  },
} as const;

export type AIConfigKey = keyof typeof AI_CONFIG.temperature;
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import type { LanguageModel } from "ai";

/**
 * Returns the configured server-side Gemini language model.
 * Priority:
 * 1. Direct Gemini API key (GOOGLE_GENERATIVE_AI_API_KEY / GEMINI_API_KEY)
 * 2. Vercel AI Gateway (AI_GATEWAY_API_KEY or VERCEL_OIDC_TOKEN)
 * 3. null (triggers deterministic local financial assistant fallback)
 */
export function getGeminiModel(): LanguageModel | null {
  const directKey =
    process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim() ||
    process.env.GEMINI_API_KEY?.trim();

  if (directKey) {
    const google = createGoogleGenerativeAI({ apiKey: directKey });
    return google("gemini-2.5-flash");
  }

  if (
    process.env.AI_GATEWAY_API_KEY?.trim() ||
    process.env.VERCEL_OIDC_TOKEN?.trim()
  ) {
    return (process.env.AI_GATEWAY_MODEL?.trim() ||
      "google/gemini-2.5-flash") as unknown as LanguageModel;
  }

  return null;
}

export function hasConfiguredAiProvider(): boolean {
  return Boolean(
    process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim() ||
      process.env.GEMINI_API_KEY?.trim() ||
      process.env.AI_GATEWAY_API_KEY?.trim() ||
      process.env.VERCEL_OIDC_TOKEN?.trim()
  );
}

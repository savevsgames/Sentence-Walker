import OpenAI from "openai";
import { zodResponseFormat } from "openai/helpers/zod";
import {
  NavigationResponseSchema,
  type NavigationResponse,
  type NavigationContext,
} from "../schemas/navigation";
import { buildSystemPrompt, buildUserPrompt, buildImagePrompt } from "./promptBuilder";

// Initialize OpenAI client
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// Retry configuration
const MAX_RETRIES = 3;
const BASE_DELAY_MS = 1000;

/**
 * Sleep helper with jitter
 */
function sleep(ms: number): Promise<void> {
  const jitter = Math.random() * 200;
  return new Promise((resolve) => setTimeout(resolve, ms + jitter));
}

/**
 * Retry wrapper with exponential backoff
 */
async function withRetry<T>(
  operation: () => Promise<T>,
  operationName: string
): Promise<T> {
  let lastError: Error | null = null;

  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error as Error;
      const isRateLimited =
        error instanceof OpenAI.APIError && error.status === 429;
      const isServerError =
        error instanceof OpenAI.APIError && error.status >= 500;

      if (isRateLimited || isServerError) {
        const delay = BASE_DELAY_MS * Math.pow(2, attempt);
        console.log(
          `[${operationName}] Attempt ${attempt + 1} failed (${isRateLimited ? "rate limited" : "server error"}), retrying in ${delay}ms...`
        );
        await sleep(delay);
        continue;
      }

      // Don't retry other errors
      throw error;
    }
  }

  throw lastError || new Error(`${operationName} failed after ${MAX_RETRIES} attempts`);
}

/**
 * Get navigation choices from GPT-4o-mini using structured outputs
 */
export async function getNavigationChoices(
  context: NavigationContext
): Promise<NavigationResponse> {
  const systemPrompt = buildSystemPrompt();
  const userPrompt = buildUserPrompt(context);

  return withRetry(async () => {
    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      response_format: zodResponseFormat(NavigationResponseSchema, "navigation"),
      temperature: 0.8, // Some creativity, but not too wild
      max_tokens: 800,
    });

    const content = completion.choices[0]?.message?.content;

    if (!content) {
      throw new Error("No content in response");
    }

    const parsed = NavigationResponseSchema.parse(JSON.parse(content));
    return parsed;
  }, "getNavigationChoices");
}

/**
 * Generate final image using DALL-E 3
 */
export async function generateImage(params: {
  goal: string;
  styleAnchor: string;
  finalWhispers: string[];
  topTags: string[];
  collectedObjects: string[];
  journeyText: string;
}): Promise<{ imageUrl: string; revisedPrompt: string }> {
  const prompt = buildImagePrompt(params);

  return withRetry(async () => {
    const response = await openai.images.generate({
      model: "dall-e-3",
      prompt,
      n: 1,
      size: "1024x1024",
      quality: "standard",
      style: "vivid",
    });

    const imageData = response.data?.[0];

    if (!imageData || !imageData.url) {
      throw new Error("No image URL in response");
    }

    return {
      imageUrl: imageData.url,
      revisedPrompt: imageData.revised_prompt || prompt,
    };
  }, "generateImage");
}

/**
 * Check if OpenAI API is accessible
 */
export async function checkConnection(): Promise<boolean> {
  try {
    await openai.models.list();
    return true;
  } catch {
    return false;
  }
}

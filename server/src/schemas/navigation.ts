import { z } from "zod";

// Schema for a single navigation choice
// Note: OpenAI structured outputs require .nullable() instead of .optional()
export const NavigationChoiceSchema = z.object({
  phrase: z.string().min(1).max(60).describe("A short evocative phrase for this direction (2-6 words)"),
  tags: z.array(z.string()).max(4).describe("Mood/scene tags for this choice"),
  object: z.string().nullable().describe("A concrete object glimpsed in passing, or null if none"),
  progressHint: z.enum(["toward", "lateral", "away"]).describe("Whether this moves toward, laterally, or away from the goal"),
});

// Schema for the full navigation response
export const NavigationResponseSchema = z.object({
  choices: z.object({
    N: NavigationChoiceSchema,
    E: NavigationChoiceSchema,
    S: NavigationChoiceSchema,
    W: NavigationChoiceSchema,
  }).describe("The four directional choices"),
  whisper: z.string().min(1).max(120).describe("A one-line poetic reflection on the current moment"),
  newProgress: z.number().min(0).max(1).describe("The current progress toward the goal (0-1)"),
  styleAnchor: z.string().nullable().describe("If crystallizing style, a phrase describing the journey's aesthetic, otherwise null"),
  endTrigger: z.enum(["WIN", "ALT_END"]).nullable().describe("Trigger ending if conditions are met, otherwise null"),
});

// Type inference from schemas
export type NavigationChoice = z.infer<typeof NavigationChoiceSchema>;
export type NavigationResponse = z.infer<typeof NavigationResponseSchema>;

// Goal schema (matches client type)
export const GoalSchema = z.object({
  id: z.string(),
  label: z.string(),
  resonantCategories: z.array(z.string()),
  thematicKeywords: z.array(z.string()),
});

export type Goal = z.infer<typeof GoalSchema>;

// Navigation context schema (what the client sends)
export const NavigationContextSchema = z.object({
  goal: GoalSchema,
  recentPhrases: z.array(z.string()),
  recentWhispers: z.array(z.string()),
  tagHistogram: z.record(z.string(), z.number()),
  collectedObjects: z.array(z.string()),
  currentProgress: z.number().min(0).max(1),
  movesRemaining: z.number().min(0),
  styleAnchor: z.string().nullable(),
  shouldCrystallizeStyle: z.boolean(),
});

export type NavigationContext = z.infer<typeof NavigationContextSchema>;

// Image generation params schema
export const ImageGenerationParamsSchema = z.object({
  goal: z.string(),
  styleAnchor: z.string(),
  finalWhispers: z.array(z.string()),
  topTags: z.array(z.string()),
  collectedObjects: z.array(z.string()),
  journeyText: z.string(),
});

export type ImageGenerationParams = z.infer<typeof ImageGenerationParamsSchema>;

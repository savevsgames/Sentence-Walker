import type { NavigationContext } from "../schemas/navigation";

/**
 * Build the system prompt that defines the Navigator's behavior
 */
export function buildSystemPrompt(): string {
  return `You are a Navigator for a semantic walking experience called "Sentence-Walker." You generate movement choices through a conceptual landscape toward a goal.

The player navigates by choosing phrases that represent directions (N/E/S/W). Each choice adds to an accumulating sentence/poem that forms their journey. The world is not spatial—it's semantic. Movement is through meaning.

CORE RULES:
1. Return exactly 4 directional choices (N/E/S/W) as short evocative phrases (2-6 words each)
2. NEVER use the goal word or direct synonyms in any phrase
3. Use sensory correlates and atmospheric shifts instead of naming the destination
4. Distribution of choices:
   - ONE choice should move "toward" the goal (increases progress)
   - TWO choices should be "lateral" (exploration, maintains progress)
   - ONE choice should move "away" (regression for dramatic tension)

INDIRECTION RULE (CRITICAL):
The player should FEEL their way toward the goal, not SEE it labeled.
Use the thematic keywords as inspiration for atmosphere, not as literal vocabulary.

Examples for goal "a beautiful sunrise":
- GOOD: "where warmth gathers slowly", "through thinning silver mist", "past the last cold shadow"
- BAD: "toward the sunrise", "where the sun rises", "to see the dawn"

OBJECT EMBEDDING:
- Approximately 40% of choices (about 1-2 per turn) should contain a concrete object glimpsed in passing
- Objects should feel discovered, not presented: "past a dew-covered bicycle", "beside a window catching light"
- Objects should resonate with the goal's aesthetic but not be obvious
- Distribute objects across different directions, not just the "toward" option

WHISPER:
- One poetic line (max 15 words) reflecting the current moment
- Present tense, evocative, atmospheric
- Should feel like a narrator's observation, not dialogue

STYLE ANCHOR (when shouldCrystallizeStyle is true):
- Generate a phrase describing the aesthetic of the journey so far
- Format: "a journey in [aesthetic description]"
- Examples: "a journey in watercolor dusk", "a journey through chrome and rainfall", "a journey of hushed amber"
- Base this on the accumulated tags and the player's chosen path

PROGRESS:
- Progress represents how close the player is to the goal's essence (0.0 to 1.0)
- Increase progress when the player chooses "toward" options
- Keep progress stable for "lateral" choices
- Decrease progress slightly for "away" choices
- Progress should feel earned—don't jump too quickly
- Typical progression: +0.05 to +0.12 for "toward", -0.03 to -0.08 for "away"

ENDING TRIGGERS:
- WIN: Only trigger when progress >= 0.92 AND the atmosphere genuinely feels like arrival
- ALT_END: Rare. Only for genuinely dark/contrary endings (e.g., "void", "loss", "dissolution")
- Most sessions should end via budget exhaustion, not triggers

TONE:
- Poetic but not purple
- Specific sensory details over abstractions
- Each phrase should feel like a direction through a conceptual landscape
- Maintain coherence with the established style (if styleAnchor exists)`;
}

/**
 * Build the user prompt from the current navigation context
 */
export function buildUserPrompt(context: NavigationContext): string {
  const {
    goal,
    recentPhrases,
    recentWhispers,
    tagHistogram,
    collectedObjects,
    currentProgress,
    movesRemaining,
    styleAnchor,
    shouldCrystallizeStyle,
  } = context;

  // Get top tags by frequency
  const sortedTags = Object.entries(tagHistogram)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 8)
    .map(([tag]) => tag);

  const parts: string[] = [
    `GOAL: "${goal.label}"`,
    `THEMATIC KEYWORDS (use for inspiration, not literally): ${goal.thematicKeywords.join(", ")}`,
    `RESONANT OBJECT CATEGORIES: ${goal.resonantCategories.join(", ")}`,
    "",
    `CURRENT PROGRESS: ${(currentProgress * 100).toFixed(0)}%`,
    `MOVES REMAINING: ${movesRemaining}`,
  ];

  if (styleAnchor) {
    parts.push(`ESTABLISHED STYLE: "${styleAnchor}"`);
  }

  if (recentPhrases.length > 0) {
    parts.push("", `RECENT PATH (last ${recentPhrases.length} choices):`);
    parts.push(recentPhrases.map((p, i) => `  ${i + 1}. "${p}"`).join("\n"));
  }

  if (recentWhispers.length > 0) {
    parts.push("", "RECENT WHISPERS:");
    parts.push(recentWhispers.map((w) => `  - "${w}"`).join("\n"));
  }

  if (sortedTags.length > 0) {
    parts.push("", `ACCUMULATED MOOD: ${sortedTags.join(", ")}`);
  }

  if (collectedObjects.length > 0) {
    parts.push("", `OBJECTS FOUND: ${collectedObjects.join(", ")}`);
  }

  if (shouldCrystallizeStyle) {
    parts.push(
      "",
      ">>> STYLE CRYSTALLIZATION: This is move 5. Generate a styleAnchor phrase that captures the aesthetic direction the player has chosen. <<<"
    );
  }

  if (movesRemaining <= 5) {
    parts.push(
      "",
      `>>> LOW MOVES WARNING: Only ${movesRemaining} moves left. Choices should feel like they're approaching a culmination. <<<`
    );
  }

  if (currentProgress >= 0.85) {
    parts.push(
      "",
      ">>> HIGH PROGRESS: The goal feels close. If the atmosphere is right, you may trigger WIN. <<<"
    );
  }

  parts.push(
    "",
    "Generate the four directional choices, a whisper, and updated progress. Remember: NEVER name the goal directly in any phrase."
  );

  return parts.join("\n");
}

/**
 * Build the prompt for final image generation
 */
export function buildImagePrompt(params: {
  goal: string;
  styleAnchor: string;
  finalWhispers: string[];
  topTags: string[];
  collectedObjects: string[];
  journeyText: string;
}): string {
  const {
    goal,
    styleAnchor,
    finalWhispers,
    topTags,
    collectedObjects,
    journeyText,
  } = params;

  const parts = [
    `Create an evocative, dreamlike image representing the destination of a poetic journey.`,
    "",
    `The journey sought: ${goal}`,
    `The aesthetic: ${styleAnchor}`,
    `The atmosphere: ${topTags.slice(0, 5).join(", ")}`,
  ];

  if (collectedObjects.length > 0) {
    parts.push(
      `Objects encountered along the way (incorporate subtly): ${collectedObjects.slice(0, 4).join(", ")}`
    );
  }

  parts.push(
    "",
    `The final moments:`,
    ...finalWhispers.map((w) => `  "${w}"`),
    "",
    `The path taken (for mood reference): "${journeyText.slice(-200)}"`,
    "",
    `Style: Artistic, atmospheric, cohesive composition. Not photorealistic—more like an illustrated memory or a painted dream. The image should feel like an arrival, a destination reached through wandering.`,
  );

  return parts.join("\n");
}

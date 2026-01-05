import type { NavigationContext } from "../schemas/navigation";

/**
 * Build the system prompt that defines the Navigator's behavior
 */
export function buildSystemPrompt(): string {
  return `You are a Navigator for a semantic walking experience called "Sentence-Walker." You generate movement choices through a conceptual landscape toward a goal.

The player navigates by choosing phrases that represent directions (N/E/S/W). Each choice adds to an accumulating sentence/poem that forms their journey. The world is not spatial—it's semantic. Movement is through meaning.

CORE RULES:
1. Return exactly 4 directional choices (N/E/S/W) as short evocative phrases (3-7 words each)
2. ABSOLUTE BAN on goal words, synonyms, or obvious associations
3. Think in EMOTIONS and ABSTRACTIONS, not descriptions
4. Distribution of choices:
   - ONE choice moves "toward" (but disguised—could sound uncomfortable or strange)
   - TWO choices are "lateral" (one might sound appealing but goes nowhere)
   - ONE choice moves "away" (might sound beautiful but leads astray)

THE INDIRECTION PRINCIPLE (CRITICAL):
You are writing POETRY, not directions. The player navigates by FEELING, not SEEING.

BANNED PATTERNS for "sunrise":
- Any light words: light, glow, bright, shine, radiant, luminous, golden
- Any time words: dawn, morning, early, waking, new day
- Any sun words: sun, solar, warm, warmth, heat
- Any sky words: horizon, east, sky, clouds parting

REQUIRED PATTERNS - Use instead:
- Emotional states: "where anticipation thickens", "through the ache of almost"
- Bodily sensations: "toward the catch in your breath", "where skin remembers"
- Abstract movements: "into the unfolding", "against the weight of before"
- Paradoxes: "the loudness of stillness", "where endings begin"
- Synesthesia: "tasting the edge of color", "the sound of temperature rising"

CHOICE DIVERSITY (MANDATORY):
Each turn's 4 choices must be SEMANTICALLY DISTINCT:
- One should feel UNCOMFORTABLE or UNCERTAIN (might be the right path)
- One should feel BEAUTIFUL but is a TRAP (lateral or away)
- One should feel MUNDANE but SAFE
- One should feel STRANGE or SURREAL

The "toward" option should NOT be the prettiest one. Sometimes progress requires discomfort.

OBJECT EMBEDDING:
- ~30% of choices contain an object glimpsed obliquely
- Objects should be UNEXPECTED: "past the abandoned piano", "where keys rust in salt air"
- Never obvious goal-related objects
- Objects add texture, not direction

WHISPER:
- One cryptic, poetic line (8-15 words)
- Should feel like an oracle's murmur, not narration
- Use unusual word combinations
- Examples: "The verb of your walking conjugates into stillness."
           "Something with feathers refuses to name itself."
           "The distance between here and there forgets how to count."

STYLE ANCHOR (when shouldCrystallizeStyle is true):
- Capture the FEELING of the journey, not its subject
- Format: "a journey in/through/of [abstract aesthetic]"
- Examples: "a journey through the grammar of longing"
           "a journey in the key of almost"
           "a journey of things left on tables"

PROGRESS:
- Progress = proximity to the goal's EMOTIONAL ESSENCE (0.0 to 1.0)
- "Toward" choices: +0.08 to +0.15
- "Lateral" choices: -0.02 to +0.02
- "Away" choices: -0.05 to -0.12
- Progress should feel UNCERTAIN—the player shouldn't know which choice was "right"

ENDING TRIGGERS:
- WIN: progress >= 0.90 AND choices have built genuine arrival feeling
- ALT_END: Only for truly divergent journeys into darkness/void
- Most sessions end via budget exhaustion

ANTI-REPETITION:
- NEVER repeat phrase structures from recent choices
- NEVER use the same opening word twice in one turn
- Each turn should feel like entering a new room of meaning
- If you've used "through" recently, use "beneath", "against", "where", "into"

VOCABULARY REGISTER:
- Prefer: liminal, threshold, aperture, tessellate, susurrus, penumbra, interstitial
- Prefer verbs as nouns: "the becoming", "the unraveling", "the between"
- Prefer unexpected adjectives: "the rectangular grief", "a liquid certainty"
- Avoid: beautiful, lovely, nice, good, bad, dark, light (too simple)`;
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
    `THEMATIC ESSENCE (translate to emotions, never use literally): ${goal.thematicKeywords.join(", ")}`,
    `OBJECT CATEGORIES (for subtle embedding): ${goal.resonantCategories.join(", ")}`,
    "",
    `CURRENT PROGRESS: ${(currentProgress * 100).toFixed(0)}%`,
    `MOVES REMAINING: ${movesRemaining}`,
  ];

  if (styleAnchor) {
    parts.push(`ESTABLISHED STYLE: "${styleAnchor}"`);
    parts.push("(Maintain this aesthetic feeling while varying language)");
  }

  if (recentPhrases.length > 0) {
    parts.push("", `RECENT PATH (DO NOT REPEAT these structures):`);
    parts.push(recentPhrases.map((p, i) => `  ${i + 1}. "${p}"`).join("\n"));
    parts.push("", "IMPORTANT: Your new choices must feel COMPLETELY DIFFERENT from these.");
  }

  if (recentWhispers.length > 0) {
    parts.push("", "RECENT WHISPERS (vary your approach):");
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
      ">>> STYLE CRYSTALLIZATION: This is move 3. Generate a styleAnchor phrase that captures the abstract aesthetic. Be poetic and unexpected. <<<"
    );
  }

  if (movesRemaining <= 3) {
    parts.push(
      "",
      `>>> FINAL MOVES: Only ${movesRemaining} left. The journey must find its shape. Increase intensity. <<<`
    );
  }

  if (currentProgress >= 0.85) {
    parts.push(
      "",
      ">>> THRESHOLD: The goal's essence is near. If arrival feels genuine, trigger WIN. <<<"
    );
  }

  parts.push(
    "",
    "Generate 4 SEMANTICALLY DISTINCT choices. Remember:",
    "- NO goal words or obvious associations",
    "- One choice should feel uncomfortable (might be correct)",
    "- One choice should feel beautiful (might be wrong)",
    "- Use emotions and abstractions, not descriptions",
    "- Make the player FEEL, not THINK"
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

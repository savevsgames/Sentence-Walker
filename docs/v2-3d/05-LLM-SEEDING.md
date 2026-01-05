# 05 - LLM Word Seeding

## Overview

Unlike v1 where the LLM generates choices per turn, v2 pre-generates batches of words for regions. This reduces API calls and allows spatial word placement.

---

## Seeding Strategy

### Per-Region Generation

Each region gets seeded with themed words on load:

```
Player enters region
        │
        ▼
┌──────────────────┐
│ Check cache for  │
│ region words     │
└────────┬─────────┘
         │
    ┌────┴────┐
    │ cached? │
    └────┬────┘
     yes │ no
    ┌────┴────┐
    │         │
    ▼         ▼
┌───────┐  ┌───────────┐
│ Use   │  │ Call LLM  │
│ cache │  │ to seed   │
└───────┘  └─────┬─────┘
                 │
                 ▼
           ┌───────────┐
           │ Cache     │
           │ results   │
           └───────────┘
```

### Batch Size
- ~50-100 words per region
- Mix of single words and short phrases
- Variety of parts of speech

---

## API Endpoint

### Request
```typescript
// POST /api/seed-words
type SeedWordsRequest = {
  regionId: string;
  regionTheme: string;          // "contemplative", "energetic", etc.
  targetGoal?: string;          // Optional: bias toward a goal
  wordCount: number;            // 50-100
  existingWords?: string[];     // Avoid duplicates
};
```

### Response
```typescript
type SeedWordsResponse = {
  regionId: string;
  words: SeededWord[];
  generatedAt: number;
};

type SeededWord = {
  id: string;
  text: string;
  partOfSpeech: 'noun' | 'verb' | 'adjective' | 'adverb' | 'phrase';
  tags: string[];               // Mood/theme tags
  weight: number;               // 0-1, importance
  isPhrase: boolean;
};
```

---

## Server Implementation

### Route
```typescript
// server/src/routes/seedWords.ts
import { Router } from 'express';
import { generateRegionWords } from '../services/wordGenerator';
import { SeedWordsRequestSchema } from '../schemas/wordSeed';

const router = Router();

router.post('/', async (req, res) => {
  try {
    const request = SeedWordsRequestSchema.parse(req.body);

    const words = await generateRegionWords(request);

    res.json({
      regionId: request.regionId,
      words,
      generatedAt: Date.now(),
    });
  } catch (error) {
    console.error('[seed-words] Error:', error);
    res.status(500).json({ error: 'Failed to seed words' });
  }
});

export default router;
```

### Word Generator Service
```typescript
// server/src/services/wordGenerator.ts
import OpenAI from 'openai';
import { zodResponseFormat } from 'openai/helpers/zod';
import { SeededWordsSchema } from '../schemas/wordSeed';

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

export async function generateRegionWords(request: SeedWordsRequest): Promise<SeededWord[]> {
  const prompt = buildSeedPrompt(request);

  const completion = await openai.chat.completions.create({
    model: 'gpt-4o-mini',
    messages: [
      { role: 'system', content: SEED_SYSTEM_PROMPT },
      { role: 'user', content: prompt },
    ],
    response_format: zodResponseFormat(SeededWordsSchema, 'words'),
    temperature: 0.9,  // High creativity
    max_tokens: 2000,
  });

  const content = completion.choices[0]?.message?.content;
  if (!content) throw new Error('No content in response');

  const parsed = SeededWordsSchema.parse(JSON.parse(content));
  return parsed.words;
}
```

---

## Prompts

### System Prompt
```typescript
const SEED_SYSTEM_PROMPT = `You are a Word Gardener. You grow words for a 3D walking experience where players collect language to build sentences.

Your words should be:
- POETIC: Evocative, unexpected, resonant
- DIVERSE: Mix of nouns, verbs, adjectives, abstract concepts
- CONNECTABLE: Words that can combine in interesting ways
- ATMOSPHERIC: Match the region's mood

Include:
- Single evocative words
- Short phrases (2-4 words)
- Abstract nouns (concepts, feelings)
- Sensory words (textures, sounds, colors-as-feelings)
- Verbs in interesting forms (gerunds, infinitives)

Avoid:
- Common/boring words (nice, good, bad, thing)
- Direct goal words (if goal is sunrise, no "sun", "dawn", etc.)
- Clichés
- Technical jargon

Each word should have:
- The text itself
- Part of speech
- 1-3 mood/theme tags
- A weight (0.3-1.0) indicating how "important" it feels

Generate words that create a LANDSCAPE of meaning the player can wander through.`;
```

### User Prompt Builder
```typescript
function buildSeedPrompt(request: SeedWordsRequest): string {
  const parts = [
    `Generate ${request.wordCount} words/phrases for a region.`,
    '',
    `REGION: "${request.regionId}"`,
    `THEME: ${request.regionTheme}`,
  ];

  if (request.targetGoal) {
    parts.push('');
    parts.push(`GOAL HINT: The player is seeking "${request.targetGoal}".`);
    parts.push('Include words that could lead there WITHOUT naming it directly.');
    parts.push('Use emotions, sensations, and abstractions instead.');
  }

  if (request.existingWords?.length) {
    parts.push('');
    parts.push(`AVOID THESE (already used): ${request.existingWords.join(', ')}`);
  }

  parts.push('');
  parts.push('Distribution:');
  parts.push('- 40% nouns (concrete and abstract)');
  parts.push('- 25% verbs (various forms)');
  parts.push('- 20% adjectives');
  parts.push('- 15% phrases or other');

  return parts.join('\n');
}
```

---

## Schema

```typescript
// server/src/schemas/wordSeed.ts
import { z } from 'zod';

export const SeededWordSchema = z.object({
  text: z.string().min(1).max(50),
  partOfSpeech: z.enum(['noun', 'verb', 'adjective', 'adverb', 'phrase']),
  tags: z.array(z.string()).min(1).max(3),
  weight: z.number().min(0.3).max(1.0),
  isPhrase: z.boolean(),
});

export const SeededWordsSchema = z.object({
  words: z.array(SeededWordSchema).min(20).max(150),
});

export const SeedWordsRequestSchema = z.object({
  regionId: z.string(),
  regionTheme: z.string(),
  targetGoal: z.string().optional(),
  wordCount: z.number().min(20).max(150),
  existingWords: z.array(z.string()).optional(),
});
```

---

## Region Themes

Predefined themes that shape word generation:

```typescript
const REGION_THEMES = {
  threshold: {
    name: 'The Threshold',
    description: 'Beginnings, transitions, doorways',
    moods: ['liminal', 'anticipatory', 'uncertain'],
    wordBias: ['verbs of becoming', 'threshold imagery', 'edges'],
  },
  ember: {
    name: 'The Ember Field',
    description: 'Warmth, passion, intensity',
    moods: ['warm', 'urgent', 'alive'],
    wordBias: ['heat metaphors', 'heart words', 'intensity'],
  },
  stillPool: {
    name: 'The Still Pool',
    description: 'Calm, reflection, depth',
    moods: ['calm', 'reflective', 'deep'],
    wordBias: ['water imagery', 'quietude', 'contemplation'],
  },
  tangle: {
    name: 'The Tangle',
    description: 'Complexity, contradiction, maze',
    moods: ['complex', 'contradictory', 'layered'],
    wordBias: ['paradox words', 'knotted imagery', 'both/and'],
  },
  gallery: {
    name: 'The Gallery',
    description: 'Art, observation, frames',
    moods: ['observant', 'aesthetic', 'contained'],
    wordBias: ['art terms', 'seeing words', 'frames'],
  },
};
```

---

## Caching Strategy

### Redis Cache (Production)
```typescript
import Redis from 'ioredis';

const redis = new Redis(process.env.REDIS_URL);
const CACHE_TTL = 60 * 60 * 24; // 24 hours

async function getCachedWords(regionId: string): Promise<SeededWord[] | null> {
  const cached = await redis.get(`words:${regionId}`);
  return cached ? JSON.parse(cached) : null;
}

async function cacheWords(regionId: string, words: SeededWord[]): Promise<void> {
  await redis.setex(`words:${regionId}`, CACHE_TTL, JSON.stringify(words));
}
```

### In-Memory Cache (Development)
```typescript
const wordCache = new Map<string, { words: SeededWord[]; timestamp: number }>();
const CACHE_TTL = 1000 * 60 * 60; // 1 hour

function getCachedWords(regionId: string): SeededWord[] | null {
  const cached = wordCache.get(regionId);
  if (!cached) return null;
  if (Date.now() - cached.timestamp > CACHE_TTL) {
    wordCache.delete(regionId);
    return null;
  }
  return cached.words;
}
```

---

## Client Integration

### Fetching Words
```typescript
// client/src/lib/api.ts
export async function fetchRegionWords(
  regionId: string,
  theme: string,
  goal?: string
): Promise<SeededWord[]> {
  const response = await fetch(`${API_BASE}/seed-words`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      regionId,
      regionTheme: theme,
      targetGoal: goal,
      wordCount: 75,
    }),
  });

  const data = await response.json();
  return data.words;
}
```

### Loading Words into World
```typescript
// client/src/hooks/useRegionWords.ts
export function useRegionWords(regionId: string) {
  const [words, setWords] = useState<Word3D[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadWords() {
      setLoading(true);

      const region = REGIONS[regionId];
      const seededWords = await fetchRegionWords(
        regionId,
        region.theme,
        region.goalHint
      );

      // Convert to 3D words with positions
      const placedWords = placeWordsInRegion(seededWords, region);
      setWords(placedWords);
      setLoading(false);
    }

    loadWords();
  }, [regionId]);

  return { words, loading };
}
```

---

## Word Refresh

When player collects many words, region can refresh:

```typescript
function checkWordRefresh(region: Region, collectedCount: number) {
  const remainingWords = region.words.filter(w => !w.collected);
  const threshold = region.wordCount * 0.3; // 30% remaining

  if (remainingWords.length < threshold) {
    // Fetch more words
    refreshRegionWords(region.id, collectedCount);
  }
}

async function refreshRegionWords(regionId: string, existingCount: number) {
  const existingWords = getCollectedWordTexts();
  const newWords = await fetchRegionWords(
    regionId,
    getRegionTheme(regionId),
    undefined,
    existingWords // Avoid duplicates
  );

  // Add new words to region
  addWordsToRegion(regionId, newWords);
}
```

---

## Cost Optimization

### Batching
Generate words for multiple regions at once:
```typescript
async function seedAllRegions(regions: Region[]): Promise<void> {
  const promises = regions.map(r =>
    fetchRegionWords(r.id, r.theme)
  );

  const results = await Promise.all(promises);
  // Cache all results
}
```

### Caching Aggressively
- Cache for 24 hours
- Same words can be shuffled/repositioned
- Only refresh when region is depleted

### Smaller Batches
- Start with 50 words per region
- Lazy-load more when depleted
- User rarely sees all words anyway

---

## File Structure

```
server/src/
├── routes/
│   └── seedWords.ts        # API endpoint
├── services/
│   └── wordGenerator.ts    # LLM calls, caching
├── schemas/
│   └── wordSeed.ts         # Zod schemas

client/src/
├── lib/
│   └── api.ts              # Extended with seed endpoint
├── hooks/
│   └── useRegionWords.ts   # Word loading hook
```

---

## Integration Points

- **01-ARCHITECTURE.md**: API structure
- **03-WORD-ENTITIES.md**: Words become 3D entities
- **02-3D-WORLD.md**: Regions define themes

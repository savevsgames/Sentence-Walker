# Sentence-Walker Implementation Plan

## Overview

A navigable art experience where language is locomotion. Players move by choosing phrases in 4 compass directions, accumulating an emergent sentence/poem while progressing toward a goal (e.g., "beautiful sunrise"). Style emerges from early choices, objects are collected along the way, and the journey culminates in a generated image.

---

## Phase 1: Project Scaffolding

### 1.1 Initialize Project Structure

```
sentence-walker/
├── client/                     # React + Vite + TypeScript
│   ├── src/
│   │   ├── components/
│   │   ├── stores/
│   │   ├── hooks/
│   │   ├── lib/
│   │   ├── types/
│   │   ├── App.tsx
│   │   ├── main.tsx
│   │   └── index.css
│   ├── index.html
│   ├── package.json
│   ├── tsconfig.json
│   ├── vite.config.ts
│   └── tailwind.config.js
│
├── server/
│   ├── src/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── schemas/
│   │   └── index.ts
│   ├── package.json
│   └── tsconfig.json
│
└── README.md
```

### 1.2 Dependencies

**Client:**
- react, react-dom
- zustand
- tailwindcss, postcss, autoprefixer
- simplex-noise (for fog effects)
- clsx (className utility)

**Server:**
- express
- cors
- openai
- zod (schema validation)
- dotenv

---

## Phase 2: Shared Types & Data Model

### 2.1 Core Types (`client/src/types/session.ts`)

```typescript
export type Direction = "N" | "E" | "S" | "W";

export type Step = {
  id: string;
  dir: Direction;
  phrase: string;
  whisper: string;
  tags: string[];
  progress: number;
  snapshotSeed: number;
  object?: string;
};

export type Goal = {
  id: string;
  label: string;
  resonantCategories: string[];
  thematicKeywords: string[];   // for indirect language guidance
};

export type EndingType = "WIN" | "BUDGET_END" | "ALT_END";

export type SessionState = {
  // Config
  goal: Goal | null;
  movesBudget: number;

  // Journey state
  steps: Step[];
  collectedObjects: string[];
  styleAnchor: string | null;
  currentProgress: number;

  // Computed
  movesRemaining: number;

  // Ending
  ended: boolean;
  endingType?: EndingType;
  finalPrompt?: string;
  imageUrl?: string;

  // UI state
  isLoading: boolean;
  pendingChoices: NavigationChoices | null;
  error: string | null;
};

export type NavigationChoice = {
  phrase: string;
  tags: string[];
  object?: string;
  progressHint: "toward" | "lateral" | "away";
};

export type NavigationChoices = {
  N: NavigationChoice;
  E: NavigationChoice;
  S: NavigationChoice;
  W: NavigationChoice;
};

export type NavigationResponse = {
  choices: NavigationChoices;
  whisper: string;
  styleAnchor?: string;         // only present on crystallization move
  endTrigger?: "WIN" | "ALT_END";
};
```

### 2.2 Goal Presets (`client/src/lib/goals.ts`)

```typescript
export const GOALS: Goal[] = [
  {
    id: "sunrise",
    label: "a beautiful sunrise",
    resonantCategories: [
      "reflective surfaces",
      "living things awakening",
      "elevated vantage points",
      "morning rituals",
      "dew and moisture"
    ],
    thematicKeywords: [
      "warmth", "gold", "amber", "rose", "opening",
      "breath", "stillness", "horizon", "first", "gentle"
    ]
  },
  {
    id: "city-neon",
    label: "a city in neon",
    resonantCategories: [
      "glass and chrome",
      "moving vehicles",
      "illuminated signs",
      "rain-slicked surfaces",
      "silhouettes"
    ],
    thematicKeywords: [
      "pulse", "electric", "hum", "reflection", "sharp",
      "vivid", "blur", "crowd", "vertical", "glow"
    ]
  },
  {
    id: "quiet-forest",
    label: "a quiet forest",
    resonantCategories: [
      "ancient trees",
      "small creatures",
      "filtered light",
      "moss and ferns",
      "streams"
    ],
    thematicKeywords: [
      "hush", "green", "dappled", "soft", "deep",
      "root", "canopy", "whisper", "cool", "path"
    ]
  },
  {
    id: "storm-sea",
    label: "a storm at sea",
    resonantCategories: [
      "vessels and wreckage",
      "sea creatures",
      "navigation instruments",
      "rope and sail",
      "coastal landmarks"
    ],
    thematicKeywords: [
      "salt", "surge", "dark", "crash", "vast",
      "iron", "howl", "depth", "foam", "thunder"
    ]
  },
  {
    id: "desert-mirage",
    label: "a desert mirage",
    resonantCategories: [
      "ancient ruins",
      "hardy plants",
      "bones and fossils",
      "shimmering air",
      "night sky"
    ],
    thematicKeywords: [
      "heat", "shimmer", "sand", "distant", "dry",
      "silence", "ochre", "endless", "thirst", "star"
    ]
  }
];
```

---

## Phase 3: Backend Implementation

### 3.1 Server Setup (`server/src/index.ts`)

- Express server on port 3001
- CORS enabled for client origin
- JSON body parsing
- Routes: `/api/navigate`, `/api/generate-image`, `/api/health`

### 3.2 OpenAI Service (`server/src/services/openai.ts`)

- Initialize OpenAI client with API key from env
- `getNavigationChoices(context)` - GPT-4o-mini with structured outputs
- `generateImage(prompt)` - DALL-E 3 image generation
- Retry logic with exponential backoff

### 3.3 Prompt Builder (`server/src/services/promptBuilder.ts`)

Compresses session state into efficient prompt:

```typescript
type NavigationContext = {
  goal: Goal;
  recentPhrases: string[];      // last 6
  recentWhispers: string[];     // last 3
  tagHistogram: Record<string, number>;
  collectedObjects: string[];
  currentProgress: number;
  movesRemaining: number;
  styleAnchor: string | null;
  shouldCrystallizeStyle: boolean;  // true on move 5
};
```

### 3.4 Navigation Schema (`server/src/schemas/navigation.ts`)

Zod schema for structured output validation:

```typescript
const NavigationChoiceSchema = z.object({
  phrase: z.string().max(50),
  tags: z.array(z.string()).max(4),
  object: z.string().optional(),
  progressHint: z.enum(["toward", "lateral", "away"])
});

const NavigationResponseSchema = z.object({
  choices: z.object({
    N: NavigationChoiceSchema,
    E: NavigationChoiceSchema,
    S: NavigationChoiceSchema,
    W: NavigationChoiceSchema
  }),
  whisper: z.string().max(100),
  styleAnchor: z.string().optional(),
  endTrigger: z.enum(["WIN", "ALT_END"]).optional()
});
```

### 3.5 System Prompt (Navigator Contract)

```
You are a Navigator for a semantic walking experience. You generate movement choices through a conceptual landscape toward a goal.

CORE RULES:
1. Return exactly 4 directional choices (N/E/S/W) as short evocative phrases (2-6 words)
2. NEVER use the goal word or direct synonyms in phrases
3. Use sensory correlates and atmospheric shifts instead
4. One choice should move "toward" the goal (progress)
5. Two choices should be "lateral" (exploration)
6. One choice should move "away" (regression/drama)

INDIRECTION RULE:
The player should FEEL their way toward the goal, not SEE it labeled.
Use the thematic keywords as inspiration, not as vocabulary.
Example for "sunrise": say "where warmth gathers" not "toward the sunrise"

OBJECT EMBEDDING:
~40% of choices should contain a concrete object glimpsed in passing.
Objects should feel discovered: "past a dew-covered bicycle"
Distribute objects across directions, not just the "toward" option.

WHISPER:
One poetic line reflecting the current moment. Present tense. Evocative.

STYLE ANCHOR (when requested):
Generate a short phrase describing the aesthetic of the journey so far.
Format: "a journey in [aesthetic description]"
Example: "a journey in watercolor dusk" or "a journey through chrome and rainfall"

PROGRESS:
- At progress >= 0.90 with appropriate atmosphere, you may trigger WIN
- Only trigger ALT_END for genuinely dark/contrary endings (rare)
```

### 3.6 Routes

**POST /api/navigate**
- Receives compressed context
- Calls OpenAI with structured output schema
- Returns NavigationResponse

**POST /api/generate-image**
- Receives final prompt components
- Builds DALL-E prompt from journey artifacts
- Returns image URL

---

## Phase 4: State Management

### 4.1 Session Store (`client/src/stores/sessionStore.ts`)

Zustand store with actions:

```typescript
type SessionActions = {
  // Setup
  startSession: (goal: Goal, movesBudget?: number) => void;
  resetSession: () => void;

  // Navigation
  setChoices: (choices: NavigationChoices, whisper: string) => void;
  selectDirection: (dir: Direction) => void;
  backtrackTo: (stepId: string) => void;

  // Style
  setStyleAnchor: (anchor: string) => void;

  // Ending
  triggerEnding: (type: EndingType) => void;
  setFinalImage: (url: string, prompt: string) => void;

  // UI
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
};
```

### 4.2 Computed Values

- `movesRemaining`: `movesBudget - steps.length`
- `currentProgress`: latest step's progress or 0
- `tagHistogram`: aggregated from all steps
- `shouldCrystallizeStyle`: `steps.length === 5 && !styleAnchor`

---

## Phase 5: API Client

### 5.1 API Module (`client/src/lib/api.ts`)

```typescript
const API_BASE = 'http://localhost:3001/api';

export async function fetchNavigationChoices(
  context: NavigationContext
): Promise<NavigationResponse>;

export async function generateFinalImage(
  params: ImageGenerationParams
): Promise<{ imageUrl: string; revisedPrompt: string }>;
```

### 5.2 Navigation Hook (`client/src/hooks/useNavigation.ts`)

Orchestrates the navigation flow:

```typescript
export function useNavigation() {
  const store = useSessionStore();

  // Fetch new choices (called after each move or on session start)
  const fetchChoices = async () => { ... };

  // Handle direction selection
  const selectDirection = async (dir: Direction) => { ... };

  // Handle backtracking
  const backtrackTo = (stepId: string) => { ... };

  return { fetchChoices, selectDirection, backtrackTo };
}
```

---

## Phase 6: Visual System

### 6.1 World Renderer (`client/src/hooks/useWorldRenderer.ts`)

Canvas-based rendering with layers:

1. **Background Gradient Layer**
   - Base hue derived from goal
   - Saturation/lightness shift with progress
   - Smooth transitions on step change

2. **Fog Layer**
   - Simplex noise sampled at multiple octaves
   - Scrolls slowly over time
   - Opacity varies with progress (thicker when lost, clearer near goal)

3. **Particle Layer**
   - Sparse floating particles
   - Color tinted by current tags
   - Drift direction influenced by last chosen direction

4. **Goal Glow Layer**
   - Radial gradient from center-top
   - Intensity = progress * 0.8
   - Color matches goal theme

5. **Avatar Layer**
   - Simple geometric shape (diamond/circle)
   - Center of canvas
   - Subtle bob animation

6. **Ripple Effect**
   - Triggered on step selection
   - Expanding ring that fades
   - Direction-biased expansion

### 6.2 Visual Config per Goal

```typescript
type VisualTheme = {
  baseHue: number;              // 0-360
  progressHueShift: number;     // how much hue changes toward goal
  fogColor: string;
  particleColors: string[];
  glowColor: string;
};

const VISUAL_THEMES: Record<string, VisualTheme> = {
  sunrise: {
    baseHue: 240,               // starts blue/night
    progressHueShift: -200,     // shifts toward warm
    fogColor: "rgba(100, 100, 140, 0.3)",
    particleColors: ["#ffd700", "#ff6b6b", "#fff"],
    glowColor: "#ffaa00"
  },
  // ... other goals
};
```

---

## Phase 7: UI Components

### 7.1 Component Hierarchy

```
App
├── StartScreen              # Goal selection
│   └── GoalCard             # Individual goal option
│
├── GameScreen               # Main experience
│   ├── WorldView            # Canvas container
│   ├── WhisperLine          # Top narrative text
│   ├── PathPanel            # Left sidebar with journey trail
│   │   └── StepNode         # Individual step (clickable for backtrack)
│   ├── ChoiceCompass        # Bottom navigation
│   │   └── DirectionButton  # N/E/S/W choice
│   ├── ProgressRing         # Move budget indicator
│   └── StyleReveal          # Appears on crystallization
│
└── EndingScreen             # Final display
    ├── JourneyText          # Complete sentence/poem
    ├── GeneratedImage       # DALL-E result
    ├── CollectedObjects     # Objects found
    └── ShareButton          # Export options
```

### 7.2 Key Component Specs

**ChoiceCompass**
- 4 buttons arranged in compass layout
- Each shows: direction label, phrase, optional object icon
- Hover expands to show tags (subtle)
- Keyboard: arrow keys to select
- Loading state: "shimmer" animation while fetching

**PathPanel**
- Vertical list of chosen phrases
- Each step is clickable (triggers backtrack confirmation)
- Current position highlighted
- Objects shown as inline icons
- Style anchor appears as special "crystallization" node

**ProgressRing**
- Circular indicator around compass or in corner
- Segments = total moves, filled = moves used
- Color shifts as budget depletes
- Pulses gently at <20% remaining

**WhisperLine**
- Single line of text, centered top
- Typewriter animation on new whisper
- Fades slightly between moves

---

## Phase 8: Ending Flow

### 8.1 Trigger Conditions

- **WIN**: `progress >= 0.95` AND LLM returns `endTrigger: "WIN"`
- **BUDGET_END**: `movesRemaining === 0`
- **ALT_END**: LLM returns `endTrigger: "ALT_END"` (rare)

### 8.2 Final Image Generation

Prompt assembly:

```typescript
function buildFinalPrompt(session: SessionState): string {
  const parts = [
    `Goal: ${session.goal.label}`,
    `Style: ${session.styleAnchor}`,
    `Atmosphere: ${getTopTags(session.steps, 5).join(", ")}`,
    `Objects: ${session.collectedObjects.join(", ")}`,
    `Final moment: ${session.steps.slice(-3).map(s => s.whisper).join(" ")}`,
  ];

  return `Create an evocative image: ${parts.join(". ")}.
          Artistic, dreamlike, cohesive composition.`;
}
```

### 8.3 Ending Screen

- Fade transition from game screen
- Display journey as formatted text (the "sentence" they walked)
- Show generated image with loading state
- List collected objects as small icons/text
- Ending type affects framing:
  - WIN: "You arrived."
  - BUDGET_END: "The path ends here."
  - ALT_END: "A different destination."

---

## Phase 9: Implementation Order

### Sprint 1: Foundation
1. [ ] Initialize client with Vite + React + TypeScript + Tailwind
2. [ ] Initialize server with Express + TypeScript
3. [ ] Set up shared types
4. [ ] Create Zustand store with basic actions
5. [ ] Implement API client module

### Sprint 2: Backend Core
6. [ ] OpenAI service with structured outputs
7. [ ] Prompt builder with compression logic
8. [ ] Navigation route with full prompt
9. [ ] Basic error handling and retry logic

### Sprint 3: Navigation UI
10. [ ] StartScreen with goal selection
11. [ ] ChoiceCompass component
12. [ ] WhisperLine component
13. [ ] Basic navigation flow (select → fetch → display)

### Sprint 4: Journey Tracking
14. [ ] PathPanel with step display
15. [ ] Backtracking implementation
16. [ ] Progress tracking and display
17. [ ] Style crystallization flow

### Sprint 5: Visual System
18. [ ] Canvas setup and render loop
19. [ ] Background gradient layer
20. [ ] Fog layer with simplex noise
21. [ ] Particle system
22. [ ] Goal glow effect
23. [ ] Step ripple animation

### Sprint 6: Ending
24. [ ] End condition detection
25. [ ] Image generation route
26. [ ] EndingScreen component
27. [ ] Journey text formatting

### Sprint 7: Polish
28. [ ] Keyboard navigation
29. [ ] Loading states and transitions
30. [ ] Error handling UI ("compass hesitates")
31. [ ] Responsive layout
32. [ ] Final visual tuning

---

## Open Questions / Future Considerations

1. **Persistence**: Should sessions be saveable/resumable? (Defer to post-MVP)

2. **Sharing**: Export journey as image + text card? (MVP2)

3. **Sound**: Ambient audio bed that shifts with mood? (Post-MVP)

4. **Gallery**: View past journeys? (Post-MVP)

5. **Multiplayer**: Collaborative walks? (Far future)

---

## Success Criteria

MVP is complete when:
- [x] Player can select a goal and start a session
- [ ] Player can navigate using 4-direction choices
- [ ] Choices feel indirect and evocative (not menu-like)
- [ ] Style crystallizes around move 5
- [ ] Objects can be collected along the way
- [ ] Backtracking works and restores visual state
- [ ] Session ends at budget or win condition
- [ ] Final image is generated from journey artifacts
- [ ] Visual system responds to progress/tags/mood

# 01 - System Architecture

## Overview

This document defines the overall technical architecture for Sentence-Walker v2. It serves as the integration point for all other concern documents.

---

## High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                         BROWSER                                  │
│  ┌───────────────────────────────────────────────────────────┐  │
│  │                    React Application                       │  │
│  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────────┐   │  │
│  │  │   Zustand   │  │  React Three │  │   Tailwind UI   │   │  │
│  │  │   Store     │◄─┤   Fiber      │  │   Overlays      │   │  │
│  │  └──────┬──────┘  └──────┬──────┘  └────────┬────────┘   │  │
│  │         │                │                   │            │  │
│  │         └────────────────┼───────────────────┘            │  │
│  │                          │                                │  │
│  │                    ┌─────┴─────┐                          │  │
│  │                    │  Three.js │                          │  │
│  │                    │  WebGL    │                          │  │
│  │                    └───────────┘                          │  │
│  └───────────────────────────────────────────────────────────┘  │
│                              │                                   │
│                              │ HTTP/WebSocket                    │
└──────────────────────────────┼───────────────────────────────────┘
                               │
                               ▼
┌──────────────────────────────────────────────────────────────────┐
│                         SERVER                                    │
│  ┌────────────────────────────────────────────────────────────┐  │
│  │                     Express.js                              │  │
│  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────────┐  │  │
│  │  │ /api/seed    │  │ /api/generate│  │ /api/session     │  │  │
│  │  │ (words)      │  │ (image)      │  │ (persistence)    │  │  │
│  │  └──────┬───────┘  └──────┬───────┘  └────────┬─────────┘  │  │
│  │         │                 │                    │            │  │
│  │         └─────────────────┼────────────────────┘            │  │
│  │                           │                                 │  │
│  │                    ┌──────┴──────┐                          │  │
│  │                    │   OpenAI    │                          │  │
│  │                    │   Client    │                          │  │
│  │                    └─────────────┘                          │  │
│  └────────────────────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────────────────┘
```

---

## Project Structure

```
sentence-walker/
├── client/                      # React frontend
│   ├── src/
│   │   ├── components/          # v1 2D components (kept)
│   │   ├── components3d/        # v2 3D components (new)
│   │   │   ├── World/           # Main 3D scene
│   │   │   ├── WordEntity/      # Collectible word objects
│   │   │   ├── Player/          # Player controller
│   │   │   ├── Canvas/          # In-world image canvases
│   │   │   ├── Environment/     # Fog, lighting, skybox
│   │   │   └── Effects/         # Post-processing
│   │   ├── stores/
│   │   │   ├── sessionStore.ts  # v1 store (kept)
│   │   │   └── worldStore.ts    # v2 3D world state (new)
│   │   ├── hooks/
│   │   │   ├── useNavigation.ts # v1 hook (kept)
│   │   │   ├── useWordCollection.ts  # v2 (new)
│   │   │   └── usePlayerMovement.ts  # v2 (new)
│   │   ├── lib/
│   │   │   ├── api.ts           # API client (extend)
│   │   │   ├── wordPlacement.ts # Word positioning logic (new)
│   │   │   └── semanticClustering.ts # Word grouping (new)
│   │   └── types/
│   │       ├── session.ts       # v1 types (kept)
│   │       └── world.ts         # v2 3D types (new)
│   └── public/
│       └── assets/              # 3D models, textures, audio
│
├── server/                      # Express backend
│   ├── src/
│   │   ├── routes/
│   │   │   ├── navigate.ts      # v1 (kept)
│   │   │   ├── generateImage.ts # v1 (kept, maybe extend)
│   │   │   └── seedWords.ts     # v2 (new)
│   │   ├── services/
│   │   │   ├── openai.ts        # Extend for word seeding
│   │   │   ├── promptBuilder.ts # Extend for v2 prompts
│   │   │   └── wordGenerator.ts # v2 (new)
│   │   └── schemas/
│   │       ├── navigation.ts    # v1 (kept)
│   │       └── wordSeed.ts      # v2 (new)
│   └── .env
│
└── docs/
    └── v2-3d/                   # These docs
```

---

## Data Flow

### 1. World Initialization
```
Client loads → Request /api/seed → LLM generates word set →
Client places words in 3D space → Player spawns
```

### 2. Word Collection
```
Player approaches word → Collision detected →
Word added to sentence store → Word entity animates away →
UI updates → Environment mood shifts
```

### 3. Image Generation
```
Sentence reaches threshold → Request /api/generate →
LLM builds prompt → DALL-E generates image →
Image URL returned → Canvas texture updates →
Image fades in on 3D canvas
```

---

## State Management

### worldStore.ts (Zustand)

```typescript
type Word3D = {
  id: string;
  text: string;
  position: [number, number, number];
  tags: string[];
  collected: boolean;
  regionId: string;
};

type Canvas3D = {
  id: string;
  position: [number, number, number];
  rotation: [number, number, number];
  imageUrl: string | null;
  sentence: string | null;
  completed: boolean;
};

type WorldState = {
  // Words
  words: Word3D[];
  collectedWords: Word3D[];

  // Sentence
  currentSentence: string[];
  sentenceComplete: boolean;

  // Canvases
  canvases: Canvas3D[];
  activeCanvasId: string | null;

  // Player
  playerPosition: [number, number, number];

  // Environment
  currentMood: string[];
  regionId: string;

  // Actions
  collectWord: (wordId: string) => void;
  dropWord: (index: number) => void;
  reorderWords: (fromIndex: number, toIndex: number) => void;
  completeSentence: (canvasId: string) => void;
  setCanvasImage: (canvasId: string, imageUrl: string) => void;
  updatePlayerPosition: (pos: [number, number, number]) => void;
};
```

---

## API Endpoints

### Existing (v1)
- `POST /api/navigate` - Get navigation choices (keep for v1 mode)
- `POST /api/generate-image` - Generate image from journey
- `GET /api/health` - Health check

### New (v2)
- `POST /api/seed-words` - Generate words for a region
- `POST /api/generate-canvas` - Generate image for canvas (v2 variant)
- `GET /api/regions/:id` - Get region configuration
- `POST /api/session/save` - Save gallery state
- `GET /api/session/:id` - Load gallery state

---

## Component Responsibilities

### Client Components

| Component | Responsibility | Doc Reference |
|-----------|---------------|---------------|
| `<World3D>` | Root 3D scene, camera, lights | 02-3D-WORLD.md |
| `<WordEntity>` | Single word in 3D space | 03-WORD-ENTITIES.md |
| `<WordManager>` | Spawns/manages all words | 03-WORD-ENTITIES.md |
| `<SentenceRibbon>` | Shows collected words in world | 04-SENTENCE-BUILDER.md |
| `<SentenceUI>` | 2D overlay of sentence | 04-SENTENCE-BUILDER.md |
| `<PlayerController>` | Movement, camera | 07-PLAYER-CONTROLLER.md |
| `<CanvasFrame>` | In-world image display | 06-IMAGE-GENERATION.md |
| `<Environment>` | Fog, sky, mood effects | 02-3D-WORLD.md |
| `<AudioManager>` | Spatial audio | 08-AUDIO-AMBIENCE.md |

### Server Services

| Service | Responsibility | Doc Reference |
|---------|---------------|---------------|
| `wordGenerator` | LLM word seeding | 05-LLM-SEEDING.md |
| `openai.generateImage` | DALL-E calls | 06-IMAGE-GENERATION.md |
| `promptBuilder` | Prompt construction | 05-LLM-SEEDING.md |

---

## Performance Considerations

### Targets
- 60 FPS on mid-range hardware
- < 3s initial load
- < 2s word seed request
- < 15s image generation

### Strategies
- **LOD** for distant words (simpler geometry)
- **Instancing** for repeated elements
- **Frustum culling** (built into Three.js)
- **Lazy loading** regions as player approaches
- **Image compression** for canvas textures
- **Web Workers** for heavy calculations

---

## Security

- API key stays server-side only (same as v1)
- Rate limiting on LLM endpoints
- Input sanitization on user-submitted text
- CORS restricted to known origins
- Optional: session tokens for persistence

---

## Testing Strategy

- **Unit**: Store actions, utility functions
- **Component**: R3F components with @react-three/test-renderer
- **Integration**: API endpoints
- **E2E**: Playwright for full flows
- **Performance**: Lighthouse, Three.js stats panel

---

## Dependencies (New for v2)

```json
{
  "@react-three/fiber": "^8.x",
  "@react-three/drei": "^9.x",
  "@react-three/postprocessing": "^2.x",
  "three": "^0.160.x",
  "maath": "^0.10.x"
}
```

---

## Migration Path

v1 and v2 can coexist:
- v1 route: `/` or `/classic`
- v2 route: `/garden` or `/3d`
- Shared: backend, stores (extended), types

This allows gradual development without breaking v1.

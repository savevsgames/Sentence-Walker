# Sentence-Walker v2: The Word Garden

## Vision

A 3D web experience where players walk through a spatial environment collecting words and phrases. As they gather language, they build sentences that culminate in AI-generated images painted onto canvases within the world itself.

**Core Loop**: Wander → Discover Words → Collect → Build Sentence → Generate Image → Display in World

---

## Document Index

| Doc | Concern | Description |
|-----|---------|-------------|
| `01-ARCHITECTURE.md` | System Design | Overall technical architecture, data flow, tech stack |
| `02-3D-WORLD.md` | Three.js/R3F | 3D environment, camera, lighting, post-processing |
| `03-WORD-ENTITIES.md` | Word Objects | How words exist in space, interaction, collection |
| `04-SENTENCE-BUILDER.md` | UI/State | Sentence accumulation, display, completion logic |
| `05-LLM-SEEDING.md` | Backend/AI | How LLM populates the world with words |
| `06-IMAGE-GENERATION.md` | Backend/AI | Sentence → Image pipeline, canvas placement |
| `07-PLAYER-CONTROLLER.md` | Input/Movement | WASD/touch controls, camera, collision |
| `08-AUDIO-AMBIENCE.md` | Sound Design | Spatial audio, mood-reactive soundscape |
| `09-MULTIPLAYER.md` | Networking | Optional: seeing others' paths/sentences |
| `10-DEPLOYMENT.md` | DevOps | Hosting, performance, CDN, costs |

---

## Key Differences from v1

| Aspect | v1 (Current) | v2 (Word Garden) |
|--------|--------------|------------------|
| Navigation | 4 compass choices | Free 3D movement |
| Word Source | LLM per turn | LLM pre-seeds regions |
| Interaction | Click button | Walk to word, proximity collect |
| Visuals | 2D canvas effects | Full 3D environment |
| Output | Image at end | Image on canvas IN world |
| Persistence | Session only | Gallery of completed works |

---

## Tech Stack

### Frontend
- **React 18** - UI framework
- **React Three Fiber** - React renderer for Three.js
- **Drei** - R3F helpers (controls, text, effects)
- **Three.js** - 3D rendering
- **Zustand** - State management (reuse from v1)
- **Tailwind** - UI styling for overlays

### Backend
- **Express** - API server (extend from v1)
- **OpenAI GPT-4o-mini** - Word seeding
- **OpenAI DALL-E 3** - Image generation
- **Redis** (optional) - Cache generated word sets

### Infrastructure
- **Vite** - Build tool
- **Cloudflare** - CDN, tunnel for dev
- **Vercel/Railway** - Hosting options

---

## Core Mechanics Summary

### 1. The Word Garden
A stylized 3D space (abstract garden, floating islands, gallery halls) populated with words. Words exist as 3D objects - floating text, growing from surfaces, embedded in objects.

### 2. Collection
Player walks near a word → it highlights → player confirms (click/key) or auto-collects on proximity → word joins their sentence ribbon.

### 3. Sentence Building
Visible UI shows the growing sentence. Words can potentially be reordered or dropped. Sentence has a target length (8-12 words) or coherence threshold.

### 4. Image Materialization
When sentence "completes," nearby canvas activates. DALL-E generates image from sentence + context. Image fades in on the canvas. Player can continue to fill more canvases.

### 5. The Gallery
Completed canvases persist (per session or saved). Player can revisit their exhibition of sentence-images.

---

## Success Criteria

- [ ] Player can walk freely in 3D space
- [ ] Words are visible and collectible
- [ ] Sentence builds visibly as words collected
- [ ] Image generates when sentence completes
- [ ] Image displays on in-world canvas
- [ ] Environment responds to sentence mood
- [ ] Runs smoothly in browser (60fps target)
- [ ] Mobile touch controls work

---

## Development Phases

### Phase 1: Foundation
- Basic R3F scene with movement
- Static word placement (no LLM yet)
- Collection mechanic
- Sentence UI

### Phase 2: Intelligence
- LLM word seeding
- Semantic word clustering
- Image generation integration
- Canvas display

### Phase 3: Polish
- Environmental mood response
- Audio/ambience
- Post-processing effects
- Performance optimization

### Phase 4: Extension
- Multiple regions/themes
- Persistent gallery
- Multiplayer (optional)
- Mobile optimization

---

## Open Questions

1. **Word density**: How many words per region? Too sparse = boring, too dense = overwhelming
2. **Movement style**: Walking sim pace? Floating? Flying?
3. **Canvas placement**: Fixed locations? Player-placed? Procedural?
4. **Persistence**: Local storage? Account-based? Shareable URLs?
5. **Monetization**: Free art piece? Donations? Premium features?

---

## Reference & Inspiration

- *Everything* (game) - Walking through interconnected scales
- *Proteus* - Ambient exploration, world-as-music
- *Baba Is You* - Words as manipulable objects
- *AI Dungeon* - LLM-driven narrative
- *Artbreeder* - Collaborative AI art

---

## Next Steps

1. Read through each concern doc
2. Set up R3F boilerplate (can coexist with v1)
3. Prototype basic word collection in 3D
4. Integrate existing LLM backend

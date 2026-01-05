# 11 - Build Coordination

## Overview

This document provides a guide for orchestrating complex projects using AI agents, MCP servers, and separation of concerns. It's a meta-document about *how* to build, not *what* to build.

---

## Philosophy

### Why Modular AI Delegation Works

1. **Context windows are finite** - A single agent trying to hold an entire codebase in context will lose details
2. **Specialization improves quality** - An agent focused on "3D rendering" will make better decisions than one juggling everything
3. **Parallel execution** - Multiple agents can work simultaneously on independent concerns
4. **Reduced error propagation** - Mistakes in one domain don't cascade into others
5. **Human oversight scales** - You can review specialized outputs more effectively

### The Orchestrator Pattern

```
                    ┌─────────────────┐
                    │   Orchestrator  │
                    │   (You + AI)    │
                    └────────┬────────┘
                             │
        ┌────────────────────┼────────────────────┐
        │                    │                    │
        ▼                    ▼                    ▼
┌───────────────┐    ┌───────────────┐    ┌───────────────┐
│  Agent: 3D    │    │  Agent: API   │    │  Agent: Audio │
│  Specialist   │    │  Specialist   │    │  Specialist   │
└───────────────┘    └───────────────┘    └───────────────┘
        │                    │                    │
        ▼                    ▼                    ▼
┌───────────────┐    ┌───────────────┐    ┌───────────────┐
│  components/  │    │  server/      │    │  audio/       │
│  3d/          │    │  routes/      │    │  lib/         │
└───────────────┘    └───────────────┘    └───────────────┘
```

You act as the orchestrator, delegating specialized tasks to focused agents.

---

## Project Setup for Agent Success

### 1. Documentation-First Architecture

Before writing code, create docs like this project has. Each doc should:

- **Be self-contained** - An agent can read just that doc and understand the domain
- **Define interfaces** - Clear inputs/outputs to other systems
- **Include examples** - Concrete code samples, not just descriptions
- **List integration points** - Explicit connections to other docs

```
docs/
├── 00-OVERVIEW.md           # Start here, links to all others
├── 01-ARCHITECTURE.md       # System boundaries, data flow
├── 02-DOMAIN-A.md           # Self-contained domain doc
├── 03-DOMAIN-B.md           # Self-contained domain doc
└── ...
```

### 2. Clear Directory Boundaries

Structure your codebase so each agent has a clear "home":

```
src/
├── domains/
│   ├── player/              # Agent A's territory
│   │   ├── PlayerController.tsx
│   │   ├── PlayerAvatar.tsx
│   │   └── index.ts         # Public API
│   ├── words/               # Agent B's territory
│   │   ├── WordEntity.tsx
│   │   ├── WordManager.tsx
│   │   └── index.ts
│   └── audio/               # Agent C's territory
│       ├── AudioManager.ts
│       └── index.ts
├── shared/                  # Shared utilities (minimal)
│   ├── types.ts
│   └── utils.ts
└── app/                     # Integration layer
    └── World.tsx            # Composes domains
```

### 3. Type Contracts

Define shared types in a single location that all agents reference:

```typescript
// shared/types.ts - THE source of truth

export type Word3D = {
  id: string;
  text: string;
  position: [number, number, number];
  // ... complete type definition
};

export type PlayerState = {
  position: [number, number, number];
  // ...
};

// Events between domains
export type WordCollectedEvent = {
  wordId: string;
  playerId: string;
  timestamp: number;
};
```

When delegating, tell agents: "Types are defined in `shared/types.ts`. Do not modify them without explicit approval."

---

## Claude Code Delegation Strategies

### Using the Task Tool (Subagents)

Claude Code's Task tool spawns specialized subagents. Use them strategically:

```
You: "Implement the PlayerController based on docs/v2-3d/07-PLAYER-CONTROLLER.md"

Claude Code internally:
→ Spawns Task with subagent_type="general-purpose"
→ Subagent reads the doc, implements code
→ Returns results to main conversation
```

**Best practices:**

1. **One concern per task** - "Implement player movement" not "Implement player movement and audio"
2. **Reference specific docs** - "Based on docs/v2-3d/07-PLAYER-CONTROLLER.md"
3. **Define success criteria** - "Should export PlayerController component with WASD controls"
4. **Specify file locations** - "Create in src/domains/player/"

### Parallel Task Execution

When concerns are independent, request parallel execution:

```
"Implement these three features in parallel:
1. PlayerController (doc 07) → src/domains/player/
2. AudioManager (doc 08) → src/domains/audio/
3. WordEntity (doc 03) → src/domains/words/

These are independent - run them simultaneously."
```

Claude Code will spawn multiple Task agents concurrently.

### Sequential Dependencies

When tasks depend on each other:

```
"Implement in this order:
1. First: shared/types.ts with Word3D, PlayerState types
2. Then: WordManager that uses Word3D type
3. Finally: Integration in World.tsx that uses WordManager

Wait for each step to complete before starting the next."
```

---

## MCP Server Integration

### What MCP Servers Enable

MCP (Model Context Protocol) servers give Claude access to external tools:

- **File systems** - Read/write project files
- **Databases** - Query/update data
- **APIs** - Call external services
- **Custom tools** - Domain-specific operations

### Recommended MCP Setup for This Project

```json
// .mcp/config.json
{
  "servers": {
    "filesystem": {
      "command": "mcp-server-filesystem",
      "args": ["--root", "./"]
    },
    "github": {
      "command": "mcp-server-github",
      "env": {
        "GITHUB_TOKEN": "${GITHUB_TOKEN}"
      }
    },
    "postgres": {
      "command": "mcp-server-postgres",
      "env": {
        "DATABASE_URL": "${DATABASE_URL}"
      }
    }
  }
}
```

### Custom MCP Server for Project-Specific Tools

For complex projects, create custom MCP tools:

```typescript
// mcp-tools/sentence-walker-tools.ts
import { Server } from "@modelcontextprotocol/sdk/server/index.js";

const server = new Server({
  name: "sentence-walker-tools",
  version: "1.0.0",
});

// Tool: Validate word placement doesn't overlap
server.setRequestHandler("tools/call", async (request) => {
  if (request.params.name === "validate_word_positions") {
    const { words } = request.params.arguments;
    // Custom validation logic
    return { valid: true, conflicts: [] };
  }
});

// Tool: Generate test word data
server.setRequestHandler("tools/call", async (request) => {
  if (request.params.name === "generate_test_words") {
    const { count, region } = request.params.arguments;
    // Generate mock data
    return { words: [...] };
  }
});
```

---

## Delegation Prompt Templates

### For Implementing a New Feature

```markdown
## Task: Implement [Feature Name]

### Context
- Documentation: [path to doc]
- Related code: [paths to related files]
- Types defined in: shared/types.ts

### Requirements
1. [Specific requirement 1]
2. [Specific requirement 2]

### Constraints
- Do NOT modify files outside [directory]
- Use existing types from shared/types.ts
- Follow patterns established in [example file]

### Output
- Create files in [directory]
- Export public API from index.ts
- Include basic error handling

### Success Criteria
- [ ] Compiles without errors
- [ ] Exports [ComponentName]
- [ ] Handles [edge case]
```

### For Reviewing/Refactoring

```markdown
## Task: Review [Component/Module]

### Context
- Code location: [path]
- Documentation: [path to doc]

### Review Focus
1. Does implementation match documentation?
2. Are there performance concerns?
3. Is error handling adequate?
4. Are types correctly used?

### Output Format
- List of issues found (severity: high/medium/low)
- Suggested fixes for each issue
- Any missing functionality vs. documentation
```

### For Integration Work

```markdown
## Task: Integrate [Domain A] with [Domain B]

### Context
- Domain A: [path], exports [list of exports]
- Domain B: [path], exports [list of exports]
- Integration point: [where they connect]

### Requirements
1. [Domain A] should [interact how] with [Domain B]
2. Events should flow [describe flow]

### Constraints
- Modify only the integration layer, not domain internals
- Use event-based communication where possible
- Maintain domain isolation

### Output
- Integration code in [location]
- Updated imports in [files]
```

---

## Workflow: Building This Project

### Phase 1: Foundation (Sequential)

```
Step 1: Setup
├── Initialize project structure
├── Configure TypeScript, Vite, dependencies
└── Create shared/types.ts with all type definitions

Step 2: Core Infrastructure
├── Create Zustand store (stores/worldStore.ts)
├── Setup Express server skeleton
└── Configure environment variables
```

### Phase 2: Domain Implementation (Parallel)

```
Parallel Track A: 3D World
├── Agent reads: 02-3D-WORLD.md
├── Implements: Scene, Camera, Lighting, Fog
└── Output: components3d/World/

Parallel Track B: Word System
├── Agent reads: 03-WORD-ENTITIES.md, 05-LLM-SEEDING.md
├── Implements: WordEntity, WordManager, seed API
└── Output: components3d/Words/, server/routes/seedWords.ts

Parallel Track C: Player
├── Agent reads: 07-PLAYER-CONTROLLER.md
├── Implements: PlayerController, camera follow
└── Output: components3d/Player/

Parallel Track D: Audio
├── Agent reads: 08-AUDIO-AMBIENCE.md
├── Implements: AudioManager, spatial audio
└── Output: lib/audio/
```

### Phase 3: Integration (Sequential)

```
Step 1: Wire up domains
├── World.tsx imports and composes all domains
├── Store connects domain states
└── Test basic rendering

Step 2: Sentence flow
├── Agent reads: 04-SENTENCE-BUILDER.md
├── Connect word collection → sentence state → UI
└── Test word collection flow

Step 3: Image generation
├── Agent reads: 06-IMAGE-GENERATION.md
├── Connect sentence completion → API → canvas display
└── Test full flow
```

### Phase 4: Polish (Parallel)

```
Parallel: UI Polish, Performance Optimization, Audio Tuning, Testing
```

---

## Communication Patterns Between Agents

### Shared State (Zustand Store)

Domains communicate through the store, not direct imports:

```typescript
// Domain A writes
useWorldStore.getState().addCollectedWord(word);

// Domain B reads reactively
const words = useWorldStore(s => s.collectedWords);
```

### Event System (Optional, for complex flows)

```typescript
// shared/events.ts
type GameEvent =
  | { type: 'WORD_COLLECTED'; payload: { wordId: string } }
  | { type: 'SENTENCE_COMPLETE'; payload: { sentence: string } }
  | { type: 'REGION_ENTERED'; payload: { regionId: string } };

const eventBus = new EventEmitter<GameEvent>();

// Domain A emits
eventBus.emit({ type: 'WORD_COLLECTED', payload: { wordId } });

// Domain B listens
eventBus.on('WORD_COLLECTED', ({ wordId }) => {
  // React to event
});
```

### API Contracts

For client-server communication, define contracts:

```typescript
// shared/api-contracts.ts
export type SeedWordsRequest = {
  regionId: string;
  theme: string;
  count: number;
};

export type SeedWordsResponse = {
  words: SeededWord[];
  generatedAt: number;
};
```

Both client and server agents reference these contracts.

---

## Quality Gates

### Before Merging Domain Work

1. **Types check** - `tsc --noEmit` passes
2. **Lint check** - No ESLint errors
3. **Self-contained** - Domain doesn't import from other domains directly
4. **Documented exports** - index.ts exports are clear
5. **Matches spec** - Implementation aligns with documentation

### Integration Checklist

1. **Compiles together** - Full build succeeds
2. **Runtime works** - No console errors on load
3. **Flow complete** - Can complete one full user journey
4. **Performance acceptable** - 60fps on target devices

---

## Debugging Distributed Development

### When Domains Don't Integrate

1. **Check type alignment** - Are both using the same types from shared/?
2. **Check API surface** - Are exports what the integration expects?
3. **Check assumptions** - Did each agent make compatible assumptions?

### When Behavior Is Wrong

1. **Isolate the domain** - Test domain in isolation
2. **Check event flow** - Are events firing/receiving correctly?
3. **Check state updates** - Is Zustand state updating as expected?

### Rollback Strategy

Keep domains independently deployable:

```bash
# If words domain is broken, revert just that
git checkout main -- src/domains/words/
```

---

## Tools & Extensions

### Recommended VSCode Extensions

- **Claude Code** - AI assistant integration
- **TypeScript** - Type checking
- **ESLint** - Code quality
- **Prettier** - Formatting
- **GitLens** - See who changed what

### Helpful Scripts

```json
// package.json
{
  "scripts": {
    "check:types": "tsc --noEmit",
    "check:lint": "eslint src/",
    "check:all": "npm run check:types && npm run check:lint",
    "domain:player": "npm run check:types -- --project src/domains/player/",
    "domain:words": "npm run check:types -- --project src/domains/words/"
  }
}
```

### Documentation Linting

Ensure docs stay in sync with code:

```typescript
// scripts/validate-docs.ts
// Check that types mentioned in docs exist in shared/types.ts
// Check that file paths mentioned in docs exist
// Check that exports mentioned in docs are actually exported
```

---

## Anti-Patterns to Avoid

### 1. Mega-Agent
❌ "Build the entire 3D world with all features"
✅ "Build the camera system based on doc 02, section 'Camera System'"

### 2. Implicit Contracts
❌ Agent A assumes Agent B's output format
✅ Both reference explicit types in shared/types.ts

### 3. Cross-Domain Imports
❌ `import { something } from '../other-domain/internal'`
✅ `import { something } from '../other-domain'` (from index.ts)

### 4. Undocumented Decisions
❌ Agent makes architectural decision not in docs
✅ Agent asks for doc update before implementing deviation

### 5. Big Bang Integration
❌ Build all domains, then integrate everything at once
✅ Integrate incrementally, test each connection

---

## Summary: The Delegation Checklist

Before delegating a task:

- [ ] Is there a doc the agent can reference?
- [ ] Are shared types defined?
- [ ] Is the output location clear?
- [ ] Are constraints explicit?
- [ ] Is success measurable?

During delegation:

- [ ] Use Task tool for complex work
- [ ] Request parallel execution when possible
- [ ] Specify which files can/cannot be modified

After receiving results:

- [ ] Does it compile?
- [ ] Does it match the spec?
- [ ] Is it properly isolated?
- [ ] Are exports clean?

---

## Integration Points

This meta-document applies to all other docs:
- Use these patterns when implementing any doc (01-10)
- Reference this when setting up new contributors or agents
- Update this as you learn what works for your project

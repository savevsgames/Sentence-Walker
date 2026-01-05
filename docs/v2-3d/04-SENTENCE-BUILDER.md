# 04 - Sentence Builder

## Overview

The sentence builder manages the accumulation of collected words, displays the growing sentence to the player, and determines when a sentence is "complete" enough to generate an image.

---

## Sentence State

```typescript
type SentenceState = {
  // Collected words in order
  words: CollectedWord[];

  // Computed
  text: string;              // Joined words
  wordCount: number;
  isComplete: boolean;
  coherenceScore: number;    // 0-1, how "sentence-like" it is

  // Targets
  targetLength: number;      // 8-12 words typically
  minLength: number;         // Minimum to complete (6)
  maxLength: number;         // Maximum allowed (15)

  // Actions
  addWord: (word: Word3D) => void;
  removeWord: (index: number) => void;
  reorderWords: (fromIndex: number, toIndex: number) => void;
  clear: () => void;
};

type CollectedWord = {
  id: string;
  text: string;
  tags: string[];
  collectedAt: number;       // Timestamp
  position: number;          // Index in sentence
};
```

---

## Display Options

### A) 3D Ribbon (In-World)

Words trail behind the player like a ribbon:

```tsx
function SentenceRibbon() {
  const words = useWorldStore(s => s.collectedWords);
  const playerPos = useWorldStore(s => s.playerPosition);

  return (
    <group>
      {words.map((word, i) => {
        // Position words in a trailing curve
        const offset = (words.length - i) * 1.5;
        const x = playerPos[0] - offset * 0.3;
        const y = playerPos[1] + 2 + Math.sin(i * 0.5) * 0.3;
        const z = playerPos[2] - offset;

        return (
          <Text
            key={word.id}
            position={[x, y, z]}
            fontSize={0.4}
            color="#ffffff"
            opacity={0.8}
          >
            {word.text}
          </Text>
        );
      })}
    </group>
  );
}
```

### B) 2D Overlay (HUD)

Traditional UI overlay:

```tsx
function SentenceOverlay() {
  const words = useWorldStore(s => s.collectedWords);
  const targetLength = useWorldStore(s => s.targetLength);

  return (
    <div className="fixed bottom-8 left-1/2 -translate-x-1/2 max-w-2xl">
      {/* Progress bar */}
      <div className="h-1 bg-white/20 rounded mb-2">
        <div
          className="h-full bg-white/60 rounded transition-all"
          style={{ width: `${(words.length / targetLength) * 100}%` }}
        />
      </div>

      {/* Sentence */}
      <div className="bg-black/60 backdrop-blur-sm rounded-lg p-4">
        <p className="font-serif text-xl text-white/90 text-center">
          {words.map((word, i) => (
            <span
              key={word.id}
              className="inline-block mx-1 hover:text-amber-300 cursor-pointer"
              onClick={() => handleWordClick(i)}
            >
              {word.text}
            </span>
          ))}
          <span className="animate-pulse text-white/40">|</span>
        </p>
      </div>

      {/* Word count */}
      <p className="text-center text-white/40 text-sm mt-2">
        {words.length} / {targetLength} words
      </p>
    </div>
  );
}
```

### C) Hybrid (Recommended)

Both ribbon in world AND minimal HUD:

```tsx
function SentenceDisplay() {
  return (
    <>
      {/* 3D ribbon visible in world */}
      <SentenceRibbon />

      {/* Minimal HUD for count/progress */}
      <Html fullscreen>
        <SentenceHUD />
      </Html>
    </>
  );
}
```

---

## Word Management

### Adding Words
```typescript
addWord: (word: Word3D) => {
  const state = get();

  // Check max length
  if (state.words.length >= state.maxLength) {
    // Optionally: remove oldest word, or reject
    return;
  }

  const collectedWord: CollectedWord = {
    id: word.id,
    text: word.text,
    tags: word.tags,
    collectedAt: Date.now(),
    position: state.words.length,
  };

  set({
    words: [...state.words, collectedWord],
  });

  // Update text and check completion
  get().updateSentence();
}
```

### Removing Words
```typescript
removeWord: (index: number) => {
  const state = get();
  const newWords = [...state.words];
  const removed = newWords.splice(index, 1)[0];

  // Re-index remaining words
  newWords.forEach((w, i) => w.position = i);

  set({ words: newWords });

  // Return word to world? Or discard?
  // Option: word flies back to original position
  returnWordToWorld(removed);

  get().updateSentence();
}
```

### Reordering Words
```typescript
reorderWords: (fromIndex: number, toIndex: number) => {
  const state = get();
  const newWords = [...state.words];
  const [moved] = newWords.splice(fromIndex, 1);
  newWords.splice(toIndex, 0, moved);

  // Re-index
  newWords.forEach((w, i) => w.position = i);

  set({ words: newWords });
  get().updateSentence();
}
```

---

## Completion Logic

### Simple: Word Count
```typescript
function checkCompletion(words: CollectedWord[], targetLength: number): boolean {
  return words.length >= targetLength;
}
```

### Advanced: Coherence Score

Use simple heuristics or LLM to score "sentence-ness":

```typescript
function calculateCoherence(words: CollectedWord[]): number {
  const text = words.map(w => w.text).join(' ');

  let score = 0;

  // Has verb-like word?
  const hasVerb = words.some(w => w.tags.includes('verb'));
  if (hasVerb) score += 0.3;

  // Has noun-like word?
  const hasNoun = words.some(w => w.tags.includes('noun'));
  if (hasNoun) score += 0.3;

  // Reasonable length?
  if (words.length >= 5 && words.length <= 12) score += 0.2;

  // Diverse tags?
  const uniqueTags = new Set(words.flatMap(w => w.tags));
  if (uniqueTags.size >= 3) score += 0.2;

  return Math.min(score, 1);
}
```

### Completion Trigger
```typescript
function updateSentence() {
  const state = get();
  const text = state.words.map(w => w.text).join(' ');
  const coherence = calculateCoherence(state.words);
  const isComplete = state.words.length >= state.minLength && coherence >= 0.6;

  set({
    text,
    wordCount: state.words.length,
    coherenceScore: coherence,
    isComplete,
  });

  if (isComplete && !state.wasComplete) {
    // Trigger completion event
    onSentenceComplete(text);
  }
}
```

---

## Completion Flow

```
Sentence complete
       │
       ▼
┌──────────────────┐
│ Show completion  │
│ UI/animation     │
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ Find nearest     │
│ empty canvas     │
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ Highlight canvas │
│ prompt player    │
└────────┬─────────┘
         │ player confirms
         ▼
┌──────────────────┐
│ Generate image   │
│ (see doc 06)     │
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ Display on       │
│ canvas           │
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ Clear sentence   │
│ continue playing │
└──────────────────┘
```

---

## UI Interactions

### Word Click (Remove)
```tsx
function SentenceWord({ word, index, onRemove }) {
  return (
    <span
      className="group relative inline-block mx-1 cursor-pointer"
      onClick={() => onRemove(index)}
    >
      {word.text}
      <span className="absolute -top-6 left-1/2 -translate-x-1/2
                       opacity-0 group-hover:opacity-100 transition
                       text-xs text-red-400">
        click to remove
      </span>
    </span>
  );
}
```

### Drag to Reorder
```tsx
import { DndContext, closestCenter } from '@dnd-kit/core';
import { SortableContext, horizontalListSortingStrategy } from '@dnd-kit/sortable';

function SortableSentence() {
  const words = useWorldStore(s => s.collectedWords);
  const reorderWords = useWorldStore(s => s.reorderWords);

  const handleDragEnd = (event) => {
    const { active, over } = event;
    if (active.id !== over.id) {
      const oldIndex = words.findIndex(w => w.id === active.id);
      const newIndex = words.findIndex(w => w.id === over.id);
      reorderWords(oldIndex, newIndex);
    }
  };

  return (
    <DndContext collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
      <SortableContext items={words.map(w => w.id)} strategy={horizontalListSortingStrategy}>
        {words.map(word => (
          <SortableWord key={word.id} word={word} />
        ))}
      </SortableContext>
    </DndContext>
  );
}
```

---

## Visual Feedback

### Progress Indicator
```tsx
function SentenceProgress() {
  const count = useWorldStore(s => s.collectedWords.length);
  const target = useWorldStore(s => s.targetLength);
  const coherence = useWorldStore(s => s.coherenceScore);

  // Ring that fills as words collected
  return (
    <div className="relative w-16 h-16">
      <svg className="transform -rotate-90" viewBox="0 0 36 36">
        {/* Background circle */}
        <circle
          cx="18" cy="18" r="16"
          fill="none"
          stroke="rgba(255,255,255,0.2)"
          strokeWidth="2"
        />
        {/* Progress circle */}
        <circle
          cx="18" cy="18" r="16"
          fill="none"
          stroke={coherence > 0.6 ? '#10b981' : '#ffffff'}
          strokeWidth="2"
          strokeDasharray={`${(count / target) * 100}, 100`}
          strokeLinecap="round"
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-sm">
        {count}/{target}
      </span>
    </div>
  );
}
```

### Completion Celebration
```tsx
function CompletionAnimation() {
  const isComplete = useWorldStore(s => s.isComplete);

  if (!isComplete) return null;

  return (
    <div className="fixed inset-0 pointer-events-none flex items-center justify-center">
      <motion.div
        initial={{ scale: 0, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="text-4xl font-serif text-white"
      >
        ✨ Sentence Complete ✨
      </motion.div>
    </div>
  );
}
```

---

## Sentence Quality Hints

Show player why sentence might not be complete:

```tsx
function SentenceHints() {
  const words = useWorldStore(s => s.collectedWords);
  const coherence = useWorldStore(s => s.coherenceScore);

  const hints = [];

  if (words.length < 6) {
    hints.push('Collect more words');
  }
  if (!words.some(w => w.tags.includes('verb'))) {
    hints.push('Find an action word');
  }
  if (!words.some(w => w.tags.includes('noun'))) {
    hints.push('Find a thing or place');
  }

  if (hints.length === 0 && coherence < 0.6) {
    hints.push('The words don\'t quite connect yet');
  }

  return (
    <div className="text-white/40 text-xs text-center mt-1">
      {hints.join(' · ')}
    </div>
  );
}
```

---

## Configuration

```typescript
const SENTENCE_CONFIG = {
  minLength: 6,
  targetLength: 10,
  maxLength: 15,
  coherenceThreshold: 0.6,
  allowReordering: true,
  allowRemoval: true,
  autoComplete: false,  // vs manual "generate" button
};
```

---

## File Structure

```
components3d/
├── Sentence/
│   ├── SentenceRibbon.tsx    # 3D in-world display
│   ├── SentenceOverlay.tsx   # 2D HUD
│   ├── SentenceProgress.tsx  # Progress indicator
│   ├── SortableWord.tsx      # Draggable word
│   └── CompletionAnimation.tsx

stores/
├── sentenceStore.ts          # Sentence state (or part of worldStore)

lib/
├── sentenceUtils.ts          # Coherence calculation, etc.
```

---

## Integration Points

- **03-WORD-ENTITIES.md**: Words flow in from collection
- **06-IMAGE-GENERATION.md**: Completed sentence triggers generation
- **02-3D-WORLD.md**: Sentence mood affects environment

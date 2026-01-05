# 03 - Word Entities

## Overview

Words are the core interactive objects in the 3D world. This document covers how words exist in space, how they're rendered, and how players interact with them.

---

## Word Data Structure

```typescript
type Word3D = {
  id: string;
  text: string;
  position: [number, number, number];
  rotation: [number, number, number];

  // Metadata
  tags: string[];           // Mood/theme tags
  partOfSpeech: 'noun' | 'verb' | 'adjective' | 'adverb' | 'other';
  weight: number;           // Importance/size factor
  regionId: string;

  // State
  collected: boolean;
  visible: boolean;
  highlighted: boolean;

  // Visual
  color: string;
  fontSize: number;
  animationType: 'float' | 'pulse' | 'spin' | 'still';
};

type WordPhrase = Word3D & {
  text: string;             // Multi-word phrase
  isPhrase: true;
};
```

---

## Visual Representation

### 3D Text Options

#### A) @react-three/drei Text (Recommended)
```tsx
import { Text } from '@react-three/drei';

function WordEntity({ word }: { word: Word3D }) {
  return (
    <Text
      position={word.position}
      fontSize={word.fontSize}
      color={word.color}
      anchorX="center"
      anchorY="middle"
      font="/fonts/CormorantGaramond-Regular.ttf"
    >
      {word.text}
    </Text>
  );
}
```

#### B) Text3D for Depth
```tsx
import { Text3D, Center } from '@react-three/drei';

function WordEntity3D({ word }) {
  return (
    <Center position={word.position}>
      <Text3D
        font="/fonts/CormorantGaramond.json"
        size={0.5}
        height={0.1}
        bevelEnabled
        bevelSize={0.02}
      >
        {word.text}
        <meshStandardMaterial color={word.color} />
      </Text3D>
    </Center>
  );
}
```

#### Recommendation
Use **2D Text** (option A) for performance - 3D text is expensive. Reserve 3D for special words (objects, key phrases).

---

## Word Placement

### Spatial Distribution

Words are placed in clusters based on semantic similarity:

```typescript
function placeWordsInRegion(
  words: WordSeed[],
  regionCenter: Vector3,
  regionRadius: number
): Word3D[] {
  return words.map((word, i) => {
    // Golden angle spiral for even distribution
    const angle = i * 2.39996; // Golden angle in radians
    const radius = Math.sqrt(i / words.length) * regionRadius;

    const x = regionCenter.x + Math.cos(angle) * radius;
    const z = regionCenter.z + Math.sin(angle) * radius;
    const y = regionCenter.y + (Math.random() - 0.5) * 3; // Height variation

    return {
      ...word,
      position: [x, y, z],
      rotation: [0, Math.random() * Math.PI * 2, 0],
    };
  });
}
```

### Height Variation
- Nouns: Ground level to mid-height (0-2 units)
- Verbs: Mid-height (1-3 units)
- Adjectives: Higher, more floating (2-4 units)
- Abstract: Full range with more randomness

### Clustering
Similar-tagged words cluster together:
```typescript
function clusterBySimilarity(words: WordSeed[]): WordCluster[] {
  // Group by primary tag
  const groups = groupBy(words, w => w.tags[0]);

  return Object.entries(groups).map(([tag, tagWords]) => ({
    tag,
    words: tagWords,
    center: calculateClusterCenter(tagWords),
  }));
}
```

---

## Word States

### State Machine
```
                    ┌──────────┐
                    │  Hidden  │
                    └────┬─────┘
                         │ player approaches
                         ▼
                    ┌──────────┐
              ┌─────│  Visible │
              │     └────┬─────┘
              │          │ player near
              │          ▼
              │     ┌────────────┐
              │     │ Highlighted│
              │     └────┬───────┘
              │          │ collect action
              │          ▼
              │     ┌──────────┐
              └─────│ Collected│
                    └──────────┘
```

### State Behaviors

| State | Visual | Sound |
|-------|--------|-------|
| Hidden | Invisible/very faded | None |
| Visible | Normal opacity | None |
| Highlighted | Glowing, larger | Soft hum |
| Collected | Flies to sentence | Collection chime |

---

## Animations

### Idle Animation
```tsx
function WordEntity({ word }) {
  const meshRef = useRef<Mesh>(null);

  useFrame((state) => {
    if (!meshRef.current || word.collected) return;

    const t = state.clock.elapsedTime;

    switch (word.animationType) {
      case 'float':
        meshRef.current.position.y =
          word.position[1] + Math.sin(t + word.id.charCodeAt(0)) * 0.2;
        break;
      case 'pulse':
        const scale = 1 + Math.sin(t * 2) * 0.1;
        meshRef.current.scale.setScalar(scale);
        break;
      case 'spin':
        meshRef.current.rotation.y += 0.01;
        break;
    }
  });

  return (
    <Text ref={meshRef} {...wordProps}>
      {word.text}
    </Text>
  );
}
```

### Collection Animation
```tsx
function useCollectionAnimation(wordRef: RefObject<Mesh>, targetPosition: Vector3) {
  const [isCollecting, setIsCollecting] = useState(false);

  const collect = useCallback(() => {
    setIsCollecting(true);

    // Animate to sentence position
    gsap.to(wordRef.current.position, {
      x: targetPosition.x,
      y: targetPosition.y,
      z: targetPosition.z,
      duration: 0.8,
      ease: 'power2.inOut',
      onComplete: () => {
        // Word is now in sentence
      },
    });

    // Scale down and fade
    gsap.to(wordRef.current.scale, {
      x: 0.5,
      y: 0.5,
      z: 0.5,
      duration: 0.8,
    });
  }, [wordRef, targetPosition]);

  return { collect, isCollecting };
}
```

---

## Interaction System

### Proximity Detection
```tsx
function WordManager() {
  const words = useWorldStore(s => s.words);
  const playerPos = useWorldStore(s => s.playerPosition);
  const collectWord = useWorldStore(s => s.collectWord);

  const HIGHLIGHT_DISTANCE = 3;
  const COLLECT_DISTANCE = 1.5;

  useFrame(() => {
    const playerVec = new Vector3(...playerPos);

    words.forEach(word => {
      if (word.collected) return;

      const wordVec = new Vector3(...word.position);
      const distance = playerVec.distanceTo(wordVec);

      if (distance < COLLECT_DISTANCE) {
        // Auto-collect or highlight for manual collect
        highlightWord(word.id);
      } else if (distance < HIGHLIGHT_DISTANCE) {
        // Show as available
        showWord(word.id);
      }
    });
  });

  return (
    <>
      {words.map(word => (
        <WordEntity key={word.id} word={word} />
      ))}
    </>
  );
}
```

### Collection Input
```tsx
// Option A: Auto-collect on proximity
useEffect(() => {
  if (nearestWord && distance < COLLECT_DISTANCE) {
    collectWord(nearestWord.id);
  }
}, [nearestWord, distance]);

// Option B: Manual collect with key
useEffect(() => {
  const handleKeyDown = (e: KeyboardEvent) => {
    if (e.code === 'Space' && highlightedWord) {
      collectWord(highlightedWord.id);
    }
  };
  window.addEventListener('keydown', handleKeyDown);
  return () => window.removeEventListener('keydown', handleKeyDown);
}, [highlightedWord]);

// Option C: Click to collect
function WordEntity({ word, onClick }) {
  return (
    <Text
      onClick={() => onClick(word.id)}
      onPointerOver={() => setHovered(true)}
      onPointerOut={() => setHovered(false)}
    >
      {word.text}
    </Text>
  );
}
```

### Recommendation
**Option B (Space to collect)** with visual highlight. Gives player agency without constant clicking.

---

## Word Preview

When highlighted, show additional info:

```tsx
function WordPreview({ word }: { word: Word3D }) {
  if (!word.highlighted) return null;

  return (
    <Html position={[...word.position].map((p, i) => i === 1 ? p + 1 : p)}>
      <div className="bg-black/80 text-white p-2 rounded text-sm">
        <p className="font-serif text-lg">{word.text}</p>
        <p className="text-white/60 text-xs">
          {word.tags.join(' · ')}
        </p>
      </div>
    </Html>
  );
}
```

---

## Word Types

### Regular Words
Single words floating in space.

### Phrases
Multi-word phrases that collect as one unit:
```tsx
function PhraseEntity({ phrase }: { phrase: WordPhrase }) {
  return (
    <group position={phrase.position}>
      <Text fontSize={0.4} color={phrase.color}>
        {phrase.text}
      </Text>
      {/* Subtle container/frame */}
      <mesh>
        <boxGeometry args={[phrase.text.length * 0.3, 0.6, 0.1]} />
        <meshStandardMaterial
          color={phrase.color}
          transparent
          opacity={0.1}
        />
      </mesh>
    </group>
  );
}
```

### Object Words
Words attached to 3D objects:
```tsx
function ObjectWord({ word, objectType }) {
  return (
    <group position={word.position}>
      {/* The object */}
      <ObjectModel type={objectType} />
      {/* The word label */}
      <Text position={[0, 1.5, 0]} fontSize={0.3}>
        {word.text}
      </Text>
    </group>
  );
}
```

---

## Performance

### Instancing for Many Words
```tsx
function WordInstances({ words }) {
  const font = useFont('/fonts/CormorantGaramond.json');

  return (
    <instancedMesh args={[null, null, words.length]}>
      <textGeometry args={[words[0].text, { font, size: 0.5 }]} />
      <meshStandardMaterial />
    </instancedMesh>
  );
}
```

### Culling
```tsx
function WordEntity({ word }) {
  const { camera } = useThree();
  const [visible, setVisible] = useState(true);

  useFrame(() => {
    // Cull if too far
    const distance = camera.position.distanceTo(new Vector3(...word.position));
    setVisible(distance < 50);
  });

  if (!visible) return null;

  return <Text>{word.text}</Text>;
}
```

### LOD for Words
```tsx
function WordLOD({ word, distance }) {
  if (distance > 30) {
    // Particle/dot
    return <point position={word.position} />;
  } else if (distance > 15) {
    // Simple text
    return <Text fontSize={0.3}>{word.text}</Text>;
  } else {
    // Full text with effects
    return <WordEntityFull word={word} />;
  }
}
```

---

## File Structure

```
components3d/
├── WordEntity/
│   ├── WordEntity.tsx       # Main word component
│   ├── WordPreview.tsx      # Hover/highlight preview
│   ├── PhraseEntity.tsx     # Multi-word phrases
│   ├── ObjectWord.tsx       # Words attached to objects
│   └── WordAnimations.tsx   # Animation utilities
├── WordManager/
│   ├── WordManager.tsx      # Spawns/manages all words
│   ├── WordPlacement.ts     # Positioning logic
│   └── WordCulling.tsx      # Performance optimization
```

---

## Integration Points

- **05-LLM-SEEDING.md**: Where words come from
- **04-SENTENCE-BUILDER.md**: Where words go when collected
- **07-PLAYER-CONTROLLER.md**: Proximity detection
- **02-3D-WORLD.md**: Environment mood affects word colors

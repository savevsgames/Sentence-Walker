# 06 - Image Generation

## Overview

When a sentence is complete, it triggers image generation. The resulting image is displayed on an in-world canvas, creating a physical artifact of the player's journey.

---

## Generation Flow

```
Sentence complete
       │
       ▼
┌──────────────────┐
│ Build image      │
│ prompt           │
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ Call DALL-E 3    │
│ /api/generate    │
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ Receive URL      │
│ load texture     │
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ Apply to canvas  │
│ with animation   │
└──────────────────┘
```

---

## API Endpoint

### Request
```typescript
// POST /api/generate-canvas
type GenerateCanvasRequest = {
  sentence: string;
  words: CollectedWord[];
  regionId: string;
  mood: string[];
  canvasId: string;
};
```

### Response
```typescript
type GenerateCanvasResponse = {
  canvasId: string;
  imageUrl: string;
  revisedPrompt: string;
  generatedAt: number;
};
```

---

## Prompt Building

```typescript
// server/src/services/promptBuilder.ts

export function buildCanvasPrompt(request: GenerateCanvasRequest): string {
  const { sentence, words, regionId, mood } = request;

  // Extract unique tags
  const allTags = [...new Set(words.flatMap(w => w.tags))];
  const topTags = allTags.slice(0, 5);

  // Get word types
  const nouns = words.filter(w => w.partOfSpeech === 'noun').map(w => w.text);
  const verbs = words.filter(w => w.partOfSpeech === 'verb').map(w => w.text);
  const adjectives = words.filter(w => w.partOfSpeech === 'adjective').map(w => w.text);

  const parts = [
    `Create a dreamlike, artistic image inspired by this collected sentence:`,
    '',
    `"${sentence}"`,
    '',
    `Mood/atmosphere: ${mood.join(', ')}`,
    `Themes: ${topTags.join(', ')}`,
    '',
  ];

  if (nouns.length > 0) {
    parts.push(`Key subjects (incorporate subtly): ${nouns.slice(0, 3).join(', ')}`);
  }

  if (adjectives.length > 0) {
    parts.push(`Qualities: ${adjectives.slice(0, 3).join(', ')}`);
  }

  if (verbs.length > 0) {
    parts.push(`Sense of motion/action: ${verbs.slice(0, 2).join(', ')}`);
  }

  parts.push('');
  parts.push('Style guidelines:');
  parts.push('- Artistic and evocative, not photorealistic');
  parts.push('- Like a painted memory or illustrated dream');
  parts.push('- Cohesive composition with depth');
  parts.push('- Muted, atmospheric color palette');
  parts.push('- The image should FEEL like the sentence, not literally depict it');

  return parts.join('\n');
}
```

---

## Server Implementation

```typescript
// server/src/routes/generateCanvas.ts

router.post('/', async (req, res) => {
  try {
    const request = GenerateCanvasRequestSchema.parse(req.body);

    console.log(`[generate-canvas] Generating for: "${request.sentence.slice(0, 50)}..."`);

    const prompt = buildCanvasPrompt(request);

    const response = await openai.images.generate({
      model: 'dall-e-3',
      prompt,
      n: 1,
      size: '1024x1024',
      quality: 'standard',
      style: 'vivid',
    });

    const imageData = response.data?.[0];
    if (!imageData?.url) {
      throw new Error('No image URL in response');
    }

    console.log(`[generate-canvas] Image generated successfully`);

    res.json({
      canvasId: request.canvasId,
      imageUrl: imageData.url,
      revisedPrompt: imageData.revised_prompt || prompt,
      generatedAt: Date.now(),
    });
  } catch (error) {
    console.error('[generate-canvas] Error:', error);
    res.status(500).json({ error: 'Image generation failed' });
  }
});
```

---

## Canvas Component

### Data Structure
```typescript
type Canvas3D = {
  id: string;
  position: [number, number, number];
  rotation: [number, number, number];
  size: [number, number];       // width, height
  frameStyle: 'ornate' | 'minimal' | 'none';

  // State
  imageUrl: string | null;
  sentence: string | null;
  isLoading: boolean;
  completed: boolean;
  completedAt: number | null;
};
```

### 3D Component
```tsx
function CanvasFrame({ canvas }: { canvas: Canvas3D }) {
  const texture = useTexture(canvas.imageUrl || '/textures/canvas-blank.png');
  const [opacity, setOpacity] = useState(canvas.imageUrl ? 1 : 0.3);

  // Fade in animation when image loads
  useEffect(() => {
    if (canvas.imageUrl && !canvas.isLoading) {
      // Animate opacity from 0 to 1
      gsap.to({ opacity: 0 }, {
        opacity: 1,
        duration: 2,
        ease: 'power2.inOut',
        onUpdate: function() {
          setOpacity(this.targets()[0].opacity);
        },
      });
    }
  }, [canvas.imageUrl, canvas.isLoading]);

  return (
    <group position={canvas.position} rotation={canvas.rotation}>
      {/* Frame */}
      {canvas.frameStyle !== 'none' && (
        <CanvasFrameMesh style={canvas.frameStyle} size={canvas.size} />
      )}

      {/* Canvas surface */}
      <mesh>
        <planeGeometry args={canvas.size} />
        <meshStandardMaterial
          map={texture}
          transparent
          opacity={opacity}
          emissive={canvas.isLoading ? '#ffffff' : '#000000'}
          emissiveIntensity={canvas.isLoading ? 0.2 : 0}
        />
      </mesh>

      {/* Loading indicator */}
      {canvas.isLoading && (
        <Html center>
          <div className="text-white/60 text-sm animate-pulse">
            Creating...
          </div>
        </Html>
      )}

      {/* Sentence plaque */}
      {canvas.sentence && (
        <Html position={[0, -canvas.size[1] / 2 - 0.3, 0.1]}>
          <div className="bg-black/80 px-4 py-2 rounded max-w-xs">
            <p className="font-serif text-white/80 text-sm italic text-center">
              "{canvas.sentence}"
            </p>
          </div>
        </Html>
      )}
    </group>
  );
}
```

### Frame Styles
```tsx
function CanvasFrameMesh({ style, size }: { style: string; size: [number, number] }) {
  const [width, height] = size;
  const frameWidth = 0.1;

  if (style === 'minimal') {
    return (
      <lineSegments>
        <edgesGeometry args={[new BoxGeometry(width, height, 0.05)]} />
        <lineBasicMaterial color="#4a5568" />
      </lineSegments>
    );
  }

  if (style === 'ornate') {
    return (
      <mesh position={[0, 0, -0.05]}>
        <boxGeometry args={[width + frameWidth * 2, height + frameWidth * 2, 0.1]} />
        <meshStandardMaterial color="#8b7355" metalness={0.3} roughness={0.7} />
      </mesh>
    );
  }

  return null;
}
```

---

## Canvas Manager

```tsx
function CanvasManager() {
  const canvases = useWorldStore(s => s.canvases);
  const playerPos = useWorldStore(s => s.playerPosition);

  // Highlight nearest empty canvas when sentence is complete
  const sentenceComplete = useWorldStore(s => s.sentenceComplete);
  const nearestEmpty = useMemo(() => {
    if (!sentenceComplete) return null;

    const empties = canvases.filter(c => !c.completed);
    if (empties.length === 0) return null;

    return empties.reduce((nearest, canvas) => {
      const dist = distance(playerPos, canvas.position);
      const nearestDist = distance(playerPos, nearest.position);
      return dist < nearestDist ? canvas : nearest;
    });
  }, [canvases, playerPos, sentenceComplete]);

  return (
    <group>
      {canvases.map(canvas => (
        <CanvasFrame
          key={canvas.id}
          canvas={canvas}
          highlighted={canvas.id === nearestEmpty?.id}
        />
      ))}
    </group>
  );
}
```

---

## Generation Trigger

```tsx
function useGenerateCanvas() {
  const sentence = useWorldStore(s => s.text);
  const words = useWorldStore(s => s.collectedWords);
  const mood = useWorldStore(s => s.currentMood);
  const regionId = useWorldStore(s => s.regionId);
  const setCanvasLoading = useWorldStore(s => s.setCanvasLoading);
  const setCanvasImage = useWorldStore(s => s.setCanvasImage);

  const generate = useCallback(async (canvasId: string) => {
    setCanvasLoading(canvasId, true);

    try {
      const response = await fetch(`${API_BASE}/generate-canvas`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sentence,
          words,
          regionId,
          mood,
          canvasId,
        }),
      });

      const data = await response.json();

      setCanvasImage(canvasId, data.imageUrl, sentence);
    } catch (error) {
      console.error('Failed to generate canvas:', error);
      setCanvasLoading(canvasId, false);
    }
  }, [sentence, words, mood, regionId]);

  return { generate };
}
```

---

## Canvas Placement

### Fixed Positions (Gallery Style)
```typescript
const GALLERY_CANVASES: Canvas3D[] = [
  {
    id: 'canvas-1',
    position: [0, 2, -10],
    rotation: [0, 0, 0],
    size: [4, 3],
    frameStyle: 'ornate',
  },
  {
    id: 'canvas-2',
    position: [8, 2, -5],
    rotation: [0, -Math.PI / 4, 0],
    size: [3, 3],
    frameStyle: 'minimal',
  },
  // ... more canvases
];
```

### Procedural Placement
```typescript
function generateCanvasPositions(count: number, center: Vector3, radius: number): Canvas3D[] {
  const canvases: Canvas3D[] = [];

  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2;
    const x = center.x + Math.cos(angle) * radius;
    const z = center.z + Math.sin(angle) * radius;

    canvases.push({
      id: `canvas-${i}`,
      position: [x, 2, z],
      rotation: [0, angle + Math.PI, 0], // Face center
      size: [3, 2.5],
      frameStyle: i % 2 === 0 ? 'ornate' : 'minimal',
      imageUrl: null,
      sentence: null,
      isLoading: false,
      completed: false,
      completedAt: null,
    });
  }

  return canvases;
}
```

---

## Image Caching

### Texture Loading
```tsx
function useCanvasTexture(url: string | null) {
  const [texture, setTexture] = useState<Texture | null>(null);
  const loader = useMemo(() => new TextureLoader(), []);

  useEffect(() => {
    if (!url) {
      setTexture(null);
      return;
    }

    loader.load(url, (loadedTexture) => {
      loadedTexture.encoding = sRGBEncoding;
      setTexture(loadedTexture);
    });
  }, [url, loader]);

  return texture;
}
```

### URL Persistence
DALL-E URLs expire. For persistence, either:

1. **Download and re-host**: Save image to your storage
2. **Store prompt + regenerate**: Cache prompt, regenerate if needed
3. **Accept ephemeral**: Images last ~1 hour, fine for sessions

```typescript
// Option 1: Re-host to Cloudflare R2/S3
async function persistImage(dalleUrl: string, canvasId: string): Promise<string> {
  const response = await fetch(dalleUrl);
  const blob = await response.blob();

  const permanentUrl = await uploadToStorage(blob, `canvases/${canvasId}.png`);
  return permanentUrl;
}
```

---

## Animation Details

### Image Reveal
```tsx
function ImageRevealShader() {
  return (
    <shaderMaterial
      uniforms={{
        uTexture: { value: null },
        uProgress: { value: 0 },
        uDirection: { value: new Vector2(0, 1) },
      }}
      vertexShader={revealVertexShader}
      fragmentShader={`
        uniform sampler2D uTexture;
        uniform float uProgress;
        varying vec2 vUv;

        void main() {
          float reveal = smoothstep(0.0, 0.1, uProgress - (1.0 - vUv.y));
          vec4 color = texture2D(uTexture, vUv);
          gl_FragColor = vec4(color.rgb, color.a * reveal);
        }
      `}
    />
  );
}
```

### Canvas Glow
When loading or just completed, canvas glows:
```tsx
<EffectComposer>
  <SelectiveBloom
    selection={[canvasRef]}
    intensity={isLoading ? 0.5 : 0}
    luminanceThreshold={0.5}
  />
</EffectComposer>
```

---

## Gallery View

After completing canvases, player can view their gallery:

```tsx
function GalleryMode() {
  const completedCanvases = useWorldStore(s =>
    s.canvases.filter(c => c.completed)
  );

  return (
    <div className="fixed inset-0 bg-black/90 z-50 overflow-auto">
      <div className="max-w-6xl mx-auto p-8">
        <h1 className="text-3xl font-serif text-white/90 mb-8">
          Your Gallery
        </h1>

        <div className="grid grid-cols-2 md:grid-cols-3 gap-6">
          {completedCanvases.map(canvas => (
            <div key={canvas.id} className="group">
              <img
                src={canvas.imageUrl}
                alt={canvas.sentence}
                className="w-full aspect-square object-cover rounded"
              />
              <p className="mt-2 font-serif text-white/60 text-sm italic">
                "{canvas.sentence}"
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
```

---

## File Structure

```
server/src/
├── routes/
│   └── generateCanvas.ts    # API endpoint
├── services/
│   └── promptBuilder.ts     # Extended with canvas prompt

client/src/
├── components3d/
│   ├── Canvas/
│   │   ├── CanvasFrame.tsx  # 3D canvas component
│   │   ├── CanvasManager.tsx # Manages all canvases
│   │   └── FrameMesh.tsx    # Frame styles
├── hooks/
│   └── useGenerateCanvas.ts # Generation logic
├── pages/
│   └── Gallery.tsx          # 2D gallery view
```

---

## Integration Points

- **04-SENTENCE-BUILDER.md**: Sentence completion triggers generation
- **02-3D-WORLD.md**: Canvases exist in 3D space
- **01-ARCHITECTURE.md**: API structure

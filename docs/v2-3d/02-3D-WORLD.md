# 02 - 3D World Design

## Overview

This document covers the 3D environment: scene setup, camera, lighting, atmosphere, and post-processing. The world should feel like a dreamlike garden or abstract gallery where words grow and float.

---

## Scene Structure

```tsx
<Canvas>
  <Suspense fallback={<LoadingEnvironment />}>
    {/* Core */}
    <PlayerController />
    <CameraRig />

    {/* Environment */}
    <Sky />
    <Fog />
    <Ground />
    <Lighting />

    {/* Content */}
    <WordManager />
    <CanvasFrames />
    <Landmarks />

    {/* Effects */}
    <EffectComposer>
      <Bloom />
      <Vignette />
      <DepthOfField />
    </EffectComposer>
  </Suspense>
</Canvas>
```

---

## Visual Style

### Aesthetic Direction
- **Dreamlike**: Soft edges, atmospheric fog, muted colors
- **Abstract Garden**: Organic shapes, but not realistic nature
- **Gallery Elements**: Clean surfaces for canvases, framing structures
- **Liminal Space**: Between indoor and outdoor, day and night

### Color Palette
Base palette shifts based on collected word mood:

| Mood | Primary | Secondary | Fog | Sky |
|------|---------|-----------|-----|-----|
| Neutral | #4a5568 | #718096 | #e2e8f0 | #cbd5e0 |
| Warm | #c05621 | #dd6b20 | #feebc8 | #fbd38d |
| Cool | #2b6cb0 | #4299e1 | #bee3f8 | #90cdf4 |
| Dark | #1a202c | #2d3748 | #4a5568 | #2d3748 |
| Ethereal | #6b46c1 | #9f7aea | #e9d8fd | #d6bcfa |

---

## Camera System

### Type
Third-person follow camera with smooth interpolation.

### Implementation
```tsx
function CameraRig() {
  const { camera } = useThree();
  const playerPosition = useWorldStore(s => s.playerPosition);

  useFrame((state, delta) => {
    // Smooth follow
    const targetPosition = new Vector3(
      playerPosition[0],
      playerPosition[1] + 3,  // Height offset
      playerPosition[2] + 8   // Distance behind
    );

    camera.position.lerp(targetPosition, delta * 2);
    camera.lookAt(
      playerPosition[0],
      playerPosition[1] + 1,
      playerPosition[2]
    );
  });

  return null;
}
```

### Camera Behaviors
- **Orbit lock**: Camera can't clip through ground
- **Zoom**: Scroll wheel adjusts distance (5-15 units)
- **Tilt**: Slight tilt when moving fast
- **Focus shift**: Pull in closer when near word/canvas

---

## Lighting

### Setup
```tsx
function Lighting() {
  const mood = useWorldStore(s => s.currentMood);

  return (
    <>
      {/* Ambient fill */}
      <ambientLight intensity={0.4} color="#e8e8f0" />

      {/* Main directional (sun/moon) */}
      <directionalLight
        position={[10, 20, 10]}
        intensity={0.8}
        castShadow
        shadow-mapSize={[2048, 2048]}
      />

      {/* Mood-reactive point lights */}
      <pointLight
        position={[0, 5, 0]}
        intensity={0.3}
        color={getMoodColor(mood)}
      />

      {/* Hemisphere for natural feel */}
      <hemisphereLight
        skyColor="#87ceeb"
        groundColor="#3d3d3d"
        intensity={0.3}
      />
    </>
  );
}
```

### Dynamic Lighting
- Lights shift color based on sentence mood
- Intensity pulses subtly with audio
- Spotlights highlight active canvases

---

## Fog & Atmosphere

### Implementation
```tsx
function Atmosphere() {
  const mood = useWorldStore(s => s.currentMood);
  const progress = useWorldStore(s => s.sentenceProgress);

  // Fog clears as sentence builds
  const fogDensity = 0.02 - (progress * 0.01);
  const fogColor = getMoodFogColor(mood);

  return (
    <>
      <fog attach="fog" args={[fogColor, 10, 100]} />
      <color attach="background" args={[fogColor]} />
    </>
  );
}
```

### Fog Behaviors
- **Distance fog**: Hides world edges, creates mystery
- **Mood fog**: Color shifts with collected words
- **Clearing**: Fog retreats as sentence nears completion
- **Density pockets**: Thicker fog in unexplored regions

---

## Ground / Terrain

### Options

#### A) Infinite Plane (Simple)
```tsx
<mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
  <planeGeometry args={[1000, 1000]} />
  <meshStandardMaterial color="#2d3748" />
</mesh>
```

#### B) Stylized Terrain (Medium)
```tsx
function Ground() {
  const heightMap = useTexture('/textures/heightmap.png');

  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[200, 200, 128, 128]} />
      <meshStandardMaterial
        displacementMap={heightMap}
        displacementScale={5}
        color="#3d4a5c"
      />
    </mesh>
  );
}
```

#### C) Floating Islands (Complex)
Multiple disconnected platforms, bridges of words between them.

### Recommendation
Start with **B** - subtle terrain variation adds visual interest without complexity.

---

## Sky

### Implementation
```tsx
import { Sky } from '@react-three/drei';

function DreamSky() {
  const mood = useWorldStore(s => s.currentMood);

  return (
    <Sky
      distance={450000}
      sunPosition={getSunPosition(mood)}
      inclination={0.5}
      azimuth={0.25}
      turbidity={10}
      rayleigh={0.5}
      mieCoefficient={0.005}
      mieDirectionalG={0.8}
    />
  );
}
```

### Alternative: Gradient Sky
```tsx
function GradientSky() {
  return (
    <mesh>
      <sphereGeometry args={[500, 32, 32]} />
      <shaderMaterial
        side={BackSide}
        uniforms={{
          topColor: { value: new Color('#1a1a2e') },
          bottomColor: { value: new Color('#4a5568') },
        }}
        vertexShader={skyVertexShader}
        fragmentShader={skyFragmentShader}
      />
    </mesh>
  );
}
```

---

## Regions / Zones

The world is divided into thematic regions, each seeded with different word types.

### Region Structure
```typescript
type Region = {
  id: string;
  name: string;
  center: [number, number, number];
  radius: number;
  theme: string;  // "contemplative", "energetic", "mysterious"
  wordDensity: number;
  canvasCount: number;
  palette: ColorPalette;
};
```

### Region Examples
- **The Threshold**: Starting area, neutral words
- **The Ember Field**: Warm/passionate words
- **The Still Pool**: Calm/reflective words
- **The Tangle**: Complex/contradictory words
- **The Gallery**: Where canvases live

### Transitions
- Fog color shifts as player crosses boundaries
- Music crossfades between regions
- Word styles change (font, animation)

---

## Post-Processing

### Effect Stack
```tsx
import { EffectComposer, Bloom, Vignette, DepthOfField } from '@react-three/postprocessing';

function Effects() {
  return (
    <EffectComposer>
      <Bloom
        luminanceThreshold={0.6}
        luminanceSmoothing={0.9}
        intensity={0.4}
      />
      <Vignette
        offset={0.3}
        darkness={0.6}
      />
      <DepthOfField
        focusDistance={0.01}
        focalLength={0.02}
        bokehScale={2}
      />
    </EffectComposer>
  );
}
```

### Effect Purposes
- **Bloom**: Words glow when approached
- **Vignette**: Dreamlike framing
- **DoF**: Focus on nearby words, blur distance
- **Color grading**: Mood shifts

---

## Performance Optimizations

### LOD (Level of Detail)
```tsx
import { Detailed } from '@react-three/drei';

function DistantObject() {
  return (
    <Detailed distances={[0, 20, 50]}>
      <HighDetailMesh />
      <MediumDetailMesh />
      <LowDetailMesh />
    </Detailed>
  );
}
```

### Culling
- Frustum culling automatic in Three.js
- Manual distance culling for particles/effects
- Occlusion culling for indoor areas

### Instancing
```tsx
import { Instances, Instance } from '@react-three/drei';

function WordInstances({ words }) {
  return (
    <Instances limit={1000}>
      <boxGeometry />
      <meshStandardMaterial />
      {words.map(word => (
        <Instance
          key={word.id}
          position={word.position}
        />
      ))}
    </Instances>
  );
}
```

---

## Mood Response System

### How Environment Reacts to Collected Words

```typescript
function calculateEnvironmentMood(collectedWords: Word3D[]): EnvironmentSettings {
  const tags = collectedWords.flatMap(w => w.tags);
  const tagCounts = countTags(tags);

  // Determine dominant mood
  const dominantMood = getDominantMood(tagCounts);

  return {
    fogColor: MOOD_PALETTES[dominantMood].fog,
    skyTint: MOOD_PALETTES[dominantMood].sky,
    lightColor: MOOD_PALETTES[dominantMood].light,
    bloomIntensity: MOOD_BLOOM[dominantMood],
    ambientIntensity: MOOD_AMBIENT[dominantMood],
  };
}
```

### Transitions
All changes interpolate smoothly over 2-3 seconds to avoid jarring shifts.

---

## Debug Tools

```tsx
function DebugOverlay() {
  const { gl, scene, camera } = useThree();

  return (
    <>
      <Stats />  {/* FPS counter */}
      <gridHelper args={[100, 100]} />
      <axesHelper args={[5]} />
      <GizmoHelper alignment="bottom-right">
        <GizmoViewport />
      </GizmoHelper>
    </>
  );
}
```

Enable via URL param: `?debug=true`

---

## File Structure

```
components3d/
├── World/
│   ├── World3D.tsx        # Root canvas component
│   ├── CameraRig.tsx      # Camera controller
│   ├── Lighting.tsx       # Light setup
│   ├── Atmosphere.tsx     # Fog, sky
│   ├── Ground.tsx         # Terrain
│   └── Effects.tsx        # Post-processing
├── Environment/
│   ├── Region.tsx         # Region container
│   ├── RegionBoundary.tsx # Visual boundary
│   └── MoodSystem.tsx     # Environment mood logic
```

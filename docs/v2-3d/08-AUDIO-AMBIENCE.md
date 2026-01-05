# 08 - Audio & Ambience

## Overview

Audio is crucial for the dreamlike atmosphere. The soundscape should be reactive to player location, collected words, and sentence mood. Think ambient, generative, and spatial.

---

## Audio Layers

```
┌─────────────────────────────────────────────┐
│              Master Mix                      │
├─────────────────────────────────────────────┤
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  │
│  │ Ambient  │  │  Music   │  │   SFX    │  │
│  │  Layer   │  │  Layer   │  │  Layer   │  │
│  └────┬─────┘  └────┬─────┘  └────┬─────┘  │
│       │             │             │         │
│  ┌────┴────┐   ┌────┴────┐   ┌────┴────┐   │
│  │ Region  │   │  Mood   │   │ Actions │   │
│  │ ambient │   │ music   │   │  sounds │   │
│  └─────────┘   └─────────┘   └─────────┘   │
└─────────────────────────────────────────────┘
```

---

## Audio Engine

### Using Howler.js
```typescript
// lib/audio.ts
import { Howl, Howler } from 'howler';

class AudioManager {
  private ambientLayers: Map<string, Howl> = new Map();
  private musicLayers: Map<string, Howl> = new Map();
  private sfx: Map<string, Howl> = new Map();

  private currentRegion: string | null = null;
  private currentMood: string = 'neutral';

  constructor() {
    this.preloadAudio();
  }

  private preloadAudio() {
    // Ambient layers per region
    const regions = ['threshold', 'ember', 'stillPool', 'tangle', 'gallery'];
    regions.forEach(region => {
      this.ambientLayers.set(region, new Howl({
        src: [`/audio/ambient/${region}.mp3`],
        loop: true,
        volume: 0,
        preload: true,
      }));
    });

    // Mood music
    const moods = ['neutral', 'warm', 'cool', 'dark', 'ethereal'];
    moods.forEach(mood => {
      this.musicLayers.set(mood, new Howl({
        src: [`/audio/music/${mood}.mp3`],
        loop: true,
        volume: 0,
        preload: true,
      }));
    });

    // SFX
    this.sfx.set('collect', new Howl({
      src: ['/audio/sfx/collect.mp3'],
      volume: 0.5,
    }));
    this.sfx.set('complete', new Howl({
      src: ['/audio/sfx/sentence-complete.mp3'],
      volume: 0.6,
    }));
    this.sfx.set('footstep', new Howl({
      src: ['/audio/sfx/footstep.mp3'],
      volume: 0.2,
      sprite: {
        step1: [0, 200],
        step2: [200, 200],
        step3: [400, 200],
      },
    }));
  }

  setRegion(regionId: string) {
    if (regionId === this.currentRegion) return;

    // Fade out old region
    if (this.currentRegion) {
      const oldAmbient = this.ambientLayers.get(this.currentRegion);
      if (oldAmbient) {
        oldAmbient.fade(oldAmbient.volume(), 0, 2000);
      }
    }

    // Fade in new region
    const newAmbient = this.ambientLayers.get(regionId);
    if (newAmbient) {
      if (!newAmbient.playing()) {
        newAmbient.play();
      }
      newAmbient.fade(0, 0.4, 2000);
    }

    this.currentRegion = regionId;
  }

  setMood(mood: string) {
    if (mood === this.currentMood) return;

    // Crossfade music layers
    const oldMusic = this.musicLayers.get(this.currentMood);
    const newMusic = this.musicLayers.get(mood);

    if (oldMusic) {
      oldMusic.fade(oldMusic.volume(), 0, 3000);
    }

    if (newMusic) {
      if (!newMusic.playing()) {
        newMusic.play();
      }
      newMusic.fade(0, 0.3, 3000);
    }

    this.currentMood = mood;
  }

  playSFX(name: string, sprite?: string) {
    const sound = this.sfx.get(name);
    if (sound) {
      sound.play(sprite);
    }
  }

  setMasterVolume(volume: number) {
    Howler.volume(volume);
  }
}

export const audioManager = new AudioManager();
```

---

## React Integration

### Audio Context Hook
```tsx
// hooks/useAudio.ts
import { useEffect } from 'react';
import { audioManager } from '../lib/audio';

export function useAudio() {
  const currentRegion = useWorldStore(s => s.currentRegionId);
  const mood = useWorldStore(s => s.currentMood);

  // Update region ambient
  useEffect(() => {
    if (currentRegion) {
      audioManager.setRegion(currentRegion);
    }
  }, [currentRegion]);

  // Update mood music
  useEffect(() => {
    audioManager.setMood(mood);
  }, [mood]);

  return {
    playCollect: () => audioManager.playSFX('collect'),
    playComplete: () => audioManager.playSFX('complete'),
    playFootstep: () => audioManager.playSFX('footstep', `step${Math.ceil(Math.random() * 3)}`),
  };
}
```

### Word Collection Sound
```tsx
function useCollectionSound() {
  const { playCollect } = useAudio();
  const collectedWords = useWorldStore(s => s.collectedWords);
  const prevCount = useRef(collectedWords.length);

  useEffect(() => {
    if (collectedWords.length > prevCount.current) {
      playCollect();
    }
    prevCount.current = collectedWords.length;
  }, [collectedWords.length, playCollect]);
}
```

---

## Spatial Audio

### Using Three.js PositionalAudio
```tsx
import { PositionalAudio } from '@react-three/drei';

function WordSound({ word }: { word: Word3D }) {
  const soundRef = useRef<THREE.PositionalAudio>(null);

  // Ambient hum when near
  return (
    <group position={word.position}>
      <PositionalAudio
        ref={soundRef}
        url="/audio/word-hum.mp3"
        distance={5}
        loop
        autoplay
      />
    </group>
  );
}
```

### Audio Listener Setup
```tsx
function AudioListenerSetup() {
  const { camera } = useThree();

  useEffect(() => {
    const listener = new THREE.AudioListener();
    camera.add(listener);

    // Store listener for positional audio
    useWorldStore.getState().setAudioListener(listener);

    return () => {
      camera.remove(listener);
    };
  }, [camera]);

  return null;
}
```

### Spatial Word Whispers
```tsx
function WordWhisper({ word }: { word: Word3D }) {
  const listener = useWorldStore(s => s.audioListener);
  const playerPos = useWorldStore(s => s.playerPosition);
  const soundRef = useRef<THREE.PositionalAudio>(null);

  useFrame(() => {
    if (!soundRef.current) return;

    const distance = new Vector3(...playerPos).distanceTo(
      new Vector3(...word.position)
    );

    // Volume based on proximity
    const volume = Math.max(0, 1 - distance / 10);
    soundRef.current.setVolume(volume * 0.3);
  });

  if (!listener) return null;

  return (
    <positionalAudio
      ref={soundRef}
      args={[listener]}
      url={`/audio/whispers/${word.partOfSpeech}.mp3`}
      loop
      distance={10}
    />
  );
}
```

---

## Generative Audio

### Tone.js for Procedural Sound
```typescript
import * as Tone from 'tone';

class GenerativeAudio {
  private synth: Tone.PolySynth;
  private reverb: Tone.Reverb;
  private delay: Tone.FeedbackDelay;

  constructor() {
    this.reverb = new Tone.Reverb({ decay: 4, wet: 0.6 }).toDestination();
    this.delay = new Tone.FeedbackDelay('8n', 0.3).connect(this.reverb);

    this.synth = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'sine' },
      envelope: { attack: 0.5, decay: 0.3, sustain: 0.4, release: 2 },
    }).connect(this.delay);
  }

  // Play note based on word properties
  playWordNote(word: Word3D) {
    const notes = ['C4', 'E4', 'G4', 'B4', 'D5', 'F#5'];
    const note = notes[word.text.length % notes.length];

    this.synth.triggerAttackRelease(note, '4n');
  }

  // Ambient drone based on mood
  playMoodDrone(mood: string) {
    const chords: Record<string, string[]> = {
      neutral: ['C3', 'G3', 'E4'],
      warm: ['D3', 'A3', 'F#4'],
      cool: ['A2', 'E3', 'C4'],
      dark: ['E2', 'B2', 'G3'],
      ethereal: ['F3', 'C4', 'A4', 'E5'],
    };

    const chord = chords[mood] || chords.neutral;
    this.synth.triggerAttackRelease(chord, '2n');
  }
}

export const generativeAudio = new GenerativeAudio();
```

### React Hook for Generative Audio
```tsx
function useGenerativeAudio() {
  const [initialized, setInitialized] = useState(false);

  const init = useCallback(async () => {
    await Tone.start();
    setInitialized(true);
  }, []);

  const playWordNote = useCallback((word: Word3D) => {
    if (initialized) {
      generativeAudio.playWordNote(word);
    }
  }, [initialized]);

  return { init, playWordNote, initialized };
}
```

---

## Mood-Reactive Soundscape

### Mood Calculation
```typescript
function calculateAudioMood(words: CollectedWord[]): AudioMoodSettings {
  const tags = words.flatMap(w => w.tags);

  const warmCount = tags.filter(t => ['warm', 'passion', 'energy'].includes(t)).length;
  const coolCount = tags.filter(t => ['calm', 'peace', 'still'].includes(t)).length;
  const darkCount = tags.filter(t => ['dark', 'shadow', 'deep'].includes(t)).length;
  const etherealCount = tags.filter(t => ['dream', 'float', 'light'].includes(t)).length;

  const total = Math.max(1, warmCount + coolCount + darkCount + etherealCount);

  return {
    warmth: warmCount / total,
    coolness: coolCount / total,
    darkness: darkCount / total,
    etherealness: etherealCount / total,

    // Derived settings
    reverbWet: 0.3 + etherealCount / total * 0.4,
    filterFrequency: 1000 + warmCount / total * 2000,
    tempo: 60 + (warmCount - coolCount) / total * 30,
  };
}
```

### Dynamic Mixing
```typescript
class DynamicMixer {
  private context: AudioContext;
  private masterGain: GainNode;
  private filters: Map<string, BiquadFilterNode> = new Map();

  applyMoodSettings(settings: AudioMoodSettings) {
    // Adjust filter
    const mainFilter = this.filters.get('main');
    if (mainFilter) {
      mainFilter.frequency.linearRampToValueAtTime(
        settings.filterFrequency,
        this.context.currentTime + 2
      );
    }

    // Could also adjust:
    // - Reverb amount
    // - Delay time
    // - Pitch shift
    // - Compression
  }
}
```

---

## Sound Design Specifications

### Ambient Layers
| Region | Sound Character |
|--------|-----------------|
| Threshold | Wind through doorway, distant bells |
| Ember | Crackling warmth, heartbeat undertone |
| Still Pool | Water droplets, breath sounds |
| Tangle | Overlapping whispers, static |
| Gallery | Echoey space, footstep resonance |

### Word Sounds
| Part of Speech | Sound Character |
|----------------|-----------------|
| Noun | Bell tone, sustained |
| Verb | Pluck, percussive |
| Adjective | Shimmer, harmonic |
| Phrase | Chord progression |

### Event Sounds
| Event | Sound |
|-------|-------|
| Word highlight | Soft chime |
| Word collect | Crystal ping + whoosh |
| Sentence complete | Ascending arpeggio |
| Canvas reveal | Orchestral swell |
| Region transition | Crossfade + transition sting |

---

## Audio Configuration

```typescript
const AUDIO_CONFIG = {
  master: {
    volume: 0.8,
    muted: false,
  },
  ambient: {
    volume: 0.4,
    crossfadeDuration: 2000,
  },
  music: {
    volume: 0.3,
    crossfadeDuration: 3000,
  },
  sfx: {
    volume: 0.5,
    collectPitch: [0.9, 1.1], // Random range
  },
  spatial: {
    refDistance: 5,
    maxDistance: 50,
    rolloffFactor: 1,
  },
  generative: {
    enabled: true,
    reverbDecay: 4,
    delayTime: '8n',
  },
};
```

---

## Audio Settings UI

```tsx
function AudioSettings() {
  const [settings, setSettings] = useState({
    masterVolume: 0.8,
    musicVolume: 0.5,
    sfxVolume: 0.5,
    ambientVolume: 0.5,
  });

  return (
    <div className="space-y-4">
      <div>
        <label className="text-white/60 text-sm">Master Volume</label>
        <input
          type="range"
          min="0"
          max="1"
          step="0.1"
          value={settings.masterVolume}
          onChange={(e) => {
            const value = parseFloat(e.target.value);
            setSettings(s => ({ ...s, masterVolume: value }));
            audioManager.setMasterVolume(value);
          }}
          className="w-full"
        />
      </div>

      <div>
        <label className="text-white/60 text-sm">Music</label>
        <input
          type="range"
          min="0"
          max="1"
          step="0.1"
          value={settings.musicVolume}
          onChange={(e) => {
            const value = parseFloat(e.target.value);
            setSettings(s => ({ ...s, musicVolume: value }));
            audioManager.setMusicVolume(value);
          }}
          className="w-full"
        />
      </div>

      {/* Similar sliders for SFX and Ambient */}
    </div>
  );
}
```

---

## User Interaction Requirement

Audio requires user interaction to start (browser policy):

```tsx
function AudioInitializer() {
  const [audioReady, setAudioReady] = useState(false);

  const initAudio = async () => {
    await Tone.start();
    audioManager.init();
    setAudioReady(true);
  };

  if (audioReady) return null;

  return (
    <div className="fixed inset-0 bg-black/90 flex items-center justify-center z-50">
      <button
        onClick={initAudio}
        className="px-8 py-4 bg-white/10 hover:bg-white/20 rounded-lg
                   text-white font-serif text-xl transition"
      >
        Click to Begin
      </button>
    </div>
  );
}
```

---

## File Structure

```
lib/
├── audio/
│   ├── AudioManager.ts       # Main audio controller
│   ├── GenerativeAudio.ts    # Tone.js procedural audio
│   ├── SpatialAudio.ts       # 3D audio utilities
│   └── config.ts             # Audio configuration

hooks/
├── useAudio.ts               # Main audio hook
├── useGenerativeAudio.ts     # Procedural audio hook
├── useSpatialAudio.ts        # 3D audio hook

components/
├── AudioInitializer.tsx      # User interaction gate
├── AudioSettings.tsx         # Settings UI

public/audio/
├── ambient/
│   ├── threshold.mp3
│   ├── ember.mp3
│   ├── stillPool.mp3
│   └── ...
├── music/
│   ├── neutral.mp3
│   ├── warm.mp3
│   └── ...
├── sfx/
│   ├── collect.mp3
│   ├── sentence-complete.mp3
│   ├── footstep.mp3
│   └── ...
├── whispers/
│   ├── noun.mp3
│   ├── verb.mp3
│   └── ...
```

---

## Integration Points

- **02-3D-WORLD.md**: Region changes trigger ambient crossfades
- **03-WORD-ENTITIES.md**: Word proximity triggers spatial audio
- **04-SENTENCE-BUILDER.md**: Mood affects music layer
- **07-PLAYER-CONTROLLER.md**: Movement triggers footsteps

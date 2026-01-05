# 07 - Player Controller

## Overview

The player controller handles movement, camera, collision, and input for navigating the 3D word-space. It should feel fluid and dreamlike, matching the atmospheric tone.

---

## Input Methods

### Desktop Controls
| Input | Action |
|-------|--------|
| W / ↑ | Move forward |
| S / ↓ | Move backward |
| A / ← | Strafe left |
| D / → | Strafe right |
| Mouse | Look around |
| Space | Collect highlighted word |
| Shift | Sprint (optional) |
| Scroll | Zoom camera |

### Mobile Controls
| Input | Action |
|-------|--------|
| Left joystick | Movement |
| Right joystick / drag | Look |
| Tap word | Collect |
| Pinch | Zoom |

---

## Movement System

### Basic Controller
```tsx
import { useFrame, useThree } from '@react-three/fiber';
import { useKeyboardControls } from '@react-three/drei';

type Controls = {
  forward: boolean;
  backward: boolean;
  left: boolean;
  right: boolean;
  sprint: boolean;
};

function PlayerController() {
  const playerRef = useRef<Group>(null);
  const velocity = useRef(new Vector3());

  const [, getKeys] = useKeyboardControls<Controls>();

  const WALK_SPEED = 5;
  const SPRINT_SPEED = 10;
  const FRICTION = 0.85;

  useFrame((state, delta) => {
    if (!playerRef.current) return;

    const { forward, backward, left, right, sprint } = getKeys();
    const speed = sprint ? SPRINT_SPEED : WALK_SPEED;

    // Get camera direction
    const cameraDirection = new Vector3();
    state.camera.getWorldDirection(cameraDirection);
    cameraDirection.y = 0;
    cameraDirection.normalize();

    // Calculate movement direction
    const moveDirection = new Vector3();

    if (forward) moveDirection.add(cameraDirection);
    if (backward) moveDirection.sub(cameraDirection);
    if (left) moveDirection.add(cameraDirection.clone().cross(new Vector3(0, 1, 0)));
    if (right) moveDirection.sub(cameraDirection.clone().cross(new Vector3(0, 1, 0)));

    moveDirection.normalize();

    // Apply velocity
    velocity.current.add(moveDirection.multiplyScalar(speed * delta));
    velocity.current.multiplyScalar(FRICTION);

    // Update position
    playerRef.current.position.add(velocity.current);

    // Update store
    useWorldStore.getState().setPlayerPosition([
      playerRef.current.position.x,
      playerRef.current.position.y,
      playerRef.current.position.z,
    ]);
  });

  return (
    <group ref={playerRef}>
      <PlayerAvatar />
    </group>
  );
}
```

### Keyboard Controls Setup
```tsx
import { KeyboardControls } from '@react-three/drei';

const keyMap = [
  { name: 'forward', keys: ['KeyW', 'ArrowUp'] },
  { name: 'backward', keys: ['KeyS', 'ArrowDown'] },
  { name: 'left', keys: ['KeyA', 'ArrowLeft'] },
  { name: 'right', keys: ['KeyD', 'ArrowRight'] },
  { name: 'sprint', keys: ['ShiftLeft', 'ShiftRight'] },
  { name: 'collect', keys: ['Space'] },
];

function Game() {
  return (
    <KeyboardControls map={keyMap}>
      <Canvas>
        <PlayerController />
        {/* ... */}
      </Canvas>
    </KeyboardControls>
  );
}
```

---

## Camera System

### Third-Person Follow
```tsx
function ThirdPersonCamera() {
  const { camera } = useThree();
  const playerPos = useWorldStore(s => s.playerPosition);
  const [offset, setOffset] = useState({ distance: 8, height: 3 });

  // Mouse look
  const [rotation, setRotation] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (document.pointerLockElement) {
        setRotation(prev => ({
          x: prev.x - e.movementY * 0.002,
          y: prev.y - e.movementX * 0.002,
        }));
      }
    };

    window.addEventListener('mousemove', handleMouseMove);
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, []);

  useFrame((state, delta) => {
    // Clamp vertical rotation
    const clampedX = Math.max(-Math.PI / 3, Math.min(Math.PI / 3, rotation.x));

    // Calculate camera position
    const targetX = playerPos[0] - Math.sin(rotation.y) * offset.distance;
    const targetY = playerPos[1] + offset.height + Math.sin(clampedX) * offset.distance;
    const targetZ = playerPos[2] - Math.cos(rotation.y) * offset.distance;

    // Smooth interpolation
    camera.position.lerp(new Vector3(targetX, targetY, targetZ), delta * 5);

    // Look at player
    camera.lookAt(playerPos[0], playerPos[1] + 1.5, playerPos[2]);
  });

  // Zoom handler
  useEffect(() => {
    const handleWheel = (e: WheelEvent) => {
      setOffset(prev => ({
        ...prev,
        distance: Math.max(4, Math.min(15, prev.distance + e.deltaY * 0.01)),
      }));
    };

    window.addEventListener('wheel', handleWheel);
    return () => window.removeEventListener('wheel', handleWheel);
  }, []);

  return null;
}
```

### Pointer Lock
```tsx
function PointerLockControls() {
  const { gl } = useThree();

  useEffect(() => {
    const handleClick = () => {
      gl.domElement.requestPointerLock();
    };

    gl.domElement.addEventListener('click', handleClick);
    return () => gl.domElement.removeEventListener('click', handleClick);
  }, [gl]);

  return null;
}
```

### Camera Modes
```typescript
type CameraMode = 'follow' | 'orbit' | 'cinematic';

const CAMERA_MODES = {
  follow: {
    distance: 8,
    height: 3,
    lookAhead: 2,
    smoothing: 5,
  },
  orbit: {
    distance: 12,
    height: 5,
    autoRotate: true,
    rotateSpeed: 0.5,
  },
  cinematic: {
    distance: 15,
    height: 4,
    smoothing: 1,
    dollyEnabled: true,
  },
};
```

---

## Collision Detection

### Simple Ground Collision
```tsx
function useGroundCollision(playerRef: RefObject<Group>) {
  const raycaster = useMemo(() => new Raycaster(), []);

  useFrame(() => {
    if (!playerRef.current) return;

    const pos = playerRef.current.position;

    // Cast ray downward
    raycaster.set(new Vector3(pos.x, pos.y + 10, pos.z), new Vector3(0, -1, 0));

    // Check against ground mesh
    const ground = useWorldStore.getState().groundMesh;
    if (!ground) return;

    const intersects = raycaster.intersectObject(ground);

    if (intersects.length > 0) {
      const groundY = intersects[0].point.y;
      pos.y = Math.max(groundY + 0.1, pos.y); // Keep above ground
    }
  });
}
```

### Region Boundaries
```tsx
function useRegionBoundaries(playerRef: RefObject<Group>) {
  const regions = useWorldStore(s => s.regions);
  const setCurrentRegion = useWorldStore(s => s.setCurrentRegion);

  useFrame(() => {
    if (!playerRef.current) return;

    const pos = playerRef.current.position;

    // Find which region player is in
    for (const region of regions) {
      const distance = Math.sqrt(
        Math.pow(pos.x - region.center[0], 2) +
        Math.pow(pos.z - region.center[2], 2)
      );

      if (distance < region.radius) {
        setCurrentRegion(region.id);
        return;
      }
    }

    // Outside all regions - push back or allow?
    setCurrentRegion(null);
  });
}
```

### Soft Boundaries
```tsx
function useSoftBoundary(playerRef: RefObject<Group>, worldRadius: number) {
  useFrame(() => {
    if (!playerRef.current) return;

    const pos = playerRef.current.position;
    const distanceFromCenter = Math.sqrt(pos.x * pos.x + pos.z * pos.z);

    if (distanceFromCenter > worldRadius * 0.9) {
      // Push back toward center
      const pushStrength = (distanceFromCenter - worldRadius * 0.9) / (worldRadius * 0.1);
      const toCenter = new Vector3(-pos.x, 0, -pos.z).normalize();

      pos.add(toCenter.multiplyScalar(pushStrength * 0.5));
    }
  });
}
```

---

## Player Avatar

### Simple Visual
```tsx
function PlayerAvatar() {
  const meshRef = useRef<Mesh>(null);

  // Subtle floating animation
  useFrame((state) => {
    if (meshRef.current) {
      meshRef.current.position.y = Math.sin(state.clock.elapsedTime * 2) * 0.05;
    }
  });

  return (
    <group>
      {/* Main body - ethereal orb */}
      <mesh ref={meshRef}>
        <sphereGeometry args={[0.3, 16, 16]} />
        <meshStandardMaterial
          color="#ffffff"
          emissive="#4299e1"
          emissiveIntensity={0.5}
          transparent
          opacity={0.8}
        />
      </mesh>

      {/* Glow effect */}
      <pointLight intensity={0.5} distance={3} color="#4299e1" />

      {/* Shadow caster */}
      <mesh position={[0, -0.5, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.4]} />
        <meshBasicMaterial color="#000000" transparent opacity={0.3} />
      </mesh>
    </group>
  );
}
```

### Trail Effect
```tsx
function PlayerTrail() {
  const positions = useRef<Vector3[]>([]);
  const playerPos = useWorldStore(s => s.playerPosition);
  const MAX_TRAIL = 20;

  useFrame(() => {
    const current = new Vector3(...playerPos);
    positions.current.unshift(current);

    if (positions.current.length > MAX_TRAIL) {
      positions.current.pop();
    }
  });

  return (
    <group>
      {positions.current.map((pos, i) => (
        <mesh key={i} position={pos}>
          <sphereGeometry args={[0.1 * (1 - i / MAX_TRAIL)]} />
          <meshBasicMaterial
            color="#4299e1"
            transparent
            opacity={0.3 * (1 - i / MAX_TRAIL)}
          />
        </mesh>
      ))}
    </group>
  );
}
```

---

## Mobile Controls

### Virtual Joystick
```tsx
import nipplejs from 'nipplejs';

function MobileControls() {
  const [moveVector, setMoveVector] = useState({ x: 0, y: 0 });
  const joystickRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!joystickRef.current) return;

    const joystick = nipplejs.create({
      zone: joystickRef.current,
      mode: 'static',
      position: { left: '80px', bottom: '80px' },
      color: 'white',
      size: 100,
    });

    joystick.on('move', (evt, data) => {
      if (data.vector) {
        setMoveVector({ x: data.vector.x, y: data.vector.y });
      }
    });

    joystick.on('end', () => {
      setMoveVector({ x: 0, y: 0 });
    });

    return () => joystick.destroy();
  }, []);

  // Expose moveVector to player controller
  useEffect(() => {
    useWorldStore.getState().setMobileInput(moveVector);
  }, [moveVector]);

  return (
    <div
      ref={joystickRef}
      className="fixed left-0 bottom-0 w-48 h-48 z-50 md:hidden"
    />
  );
}
```

### Touch Look
```tsx
function TouchLookControls() {
  const [rotation, setRotation] = useState({ x: 0, y: 0 });
  const lastTouch = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 1) {
        // Check if touch is on right side of screen
        if (e.touches[0].clientX > window.innerWidth / 2) {
          lastTouch.current = {
            x: e.touches[0].clientX,
            y: e.touches[0].clientY,
          };
        }
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!lastTouch.current || e.touches.length !== 1) return;

      const deltaX = e.touches[0].clientX - lastTouch.current.x;
      const deltaY = e.touches[0].clientY - lastTouch.current.y;

      setRotation(prev => ({
        x: prev.x - deltaY * 0.005,
        y: prev.y - deltaX * 0.005,
      }));

      lastTouch.current = {
        x: e.touches[0].clientX,
        y: e.touches[0].clientY,
      };
    };

    const handleTouchEnd = () => {
      lastTouch.current = null;
    };

    window.addEventListener('touchstart', handleTouchStart);
    window.addEventListener('touchmove', handleTouchMove);
    window.addEventListener('touchend', handleTouchEnd);

    return () => {
      window.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleTouchEnd);
    };
  }, []);

  // Expose to camera
  useEffect(() => {
    useWorldStore.getState().setCameraRotation(rotation);
  }, [rotation]);

  return null;
}
```

---

## Movement Feel

### Smooth Acceleration
```typescript
const MOVEMENT_CONFIG = {
  acceleration: 25,
  deceleration: 15,
  maxSpeed: 8,
  sprintMultiplier: 1.8,
  turnSpeed: 3,

  // Subtle bob while moving
  bobAmount: 0.03,
  bobSpeed: 8,

  // Tilt when turning
  tiltAmount: 0.05,
  tiltSpeed: 4,
};

function applyMovementPhysics(
  velocity: Vector3,
  input: Vector3,
  delta: number
): Vector3 {
  const { acceleration, deceleration, maxSpeed } = MOVEMENT_CONFIG;

  if (input.length() > 0) {
    // Accelerate toward input direction
    velocity.add(input.clone().multiplyScalar(acceleration * delta));
  } else {
    // Decelerate
    velocity.multiplyScalar(1 - deceleration * delta);
  }

  // Clamp to max speed
  if (velocity.length() > maxSpeed) {
    velocity.normalize().multiplyScalar(maxSpeed);
  }

  return velocity;
}
```

### Camera Bob
```tsx
function useCameraBob(isMoving: boolean) {
  const bobOffset = useRef(0);

  useFrame((state, delta) => {
    if (isMoving) {
      bobOffset.current += delta * MOVEMENT_CONFIG.bobSpeed;
    }

    const bob = isMoving
      ? Math.sin(bobOffset.current) * MOVEMENT_CONFIG.bobAmount
      : 0;

    state.camera.position.y += bob;
  });
}
```

---

## Word Interaction

### Highlight Nearest Word
```tsx
function useWordHighlight() {
  const words = useWorldStore(s => s.words);
  const playerPos = useWorldStore(s => s.playerPosition);
  const setHighlightedWord = useWorldStore(s => s.setHighlightedWord);

  const HIGHLIGHT_RADIUS = 3;

  useFrame(() => {
    const playerVec = new Vector3(...playerPos);
    let nearest: Word3D | null = null;
    let nearestDist = HIGHLIGHT_RADIUS;

    for (const word of words) {
      if (word.collected) continue;

      const wordVec = new Vector3(...word.position);
      const dist = playerVec.distanceTo(wordVec);

      if (dist < nearestDist) {
        nearest = word;
        nearestDist = dist;
      }
    }

    setHighlightedWord(nearest?.id || null);
  });
}
```

### Collect Input
```tsx
function useCollectInput() {
  const highlightedWordId = useWorldStore(s => s.highlightedWordId);
  const collectWord = useWorldStore(s => s.collectWord);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && highlightedWordId) {
        e.preventDefault();
        collectWord(highlightedWordId);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [highlightedWordId, collectWord]);
}
```

---

## Configuration

```typescript
const PLAYER_CONFIG = {
  // Movement
  walkSpeed: 5,
  sprintSpeed: 10,
  acceleration: 25,
  friction: 0.85,

  // Camera
  cameraDistance: 8,
  cameraHeight: 3,
  cameraSmoothing: 5,
  minZoom: 4,
  maxZoom: 15,

  // Interaction
  collectRadius: 2,
  highlightRadius: 4,

  // Visual
  avatarColor: '#4299e1',
  trailLength: 20,
  trailEnabled: true,

  // Physics
  gravity: 9.8,
  groundOffset: 0.1,
};
```

---

## File Structure

```
components3d/
├── Player/
│   ├── PlayerController.tsx   # Main controller logic
│   ├── PlayerAvatar.tsx       # Visual representation
│   ├── PlayerTrail.tsx        # Trail effect
│   ├── ThirdPersonCamera.tsx  # Camera system
│   └── MobileControls.tsx     # Touch input
├── hooks/
│   ├── useMovement.ts         # Movement physics
│   ├── useCollision.ts        # Collision detection
│   ├── useWordHighlight.ts    # Word interaction
│   └── useCameraControls.ts   # Camera logic
```

---

## Integration Points

- **03-WORD-ENTITIES.md**: Word collection proximity
- **02-3D-WORLD.md**: Region boundaries, ground collision
- **04-SENTENCE-BUILDER.md**: Collect action triggers sentence update
- **08-AUDIO-AMBIENCE.md**: Movement sounds, footsteps

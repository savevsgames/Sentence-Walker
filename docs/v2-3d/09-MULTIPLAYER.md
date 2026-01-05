# 09 - Multiplayer (Optional)

## Overview

Multiplayer adds a social dimension: see other players wandering, observe their sentence fragments, and encounter their completed canvases. This is **optional** and can be added after core single-player experience is solid.

---

## Multiplayer Philosophy

### Not Competitive
- Players don't compete for words
- Words are instanced per player
- Canvases can be shared or personal

### Ambient Presence
- See other players as ethereal figures
- Glimpse fragments of their sentences
- Shared wonder, not interaction pressure

### Asynchronous Elements
- See canvases from past players
- Leave "echoes" of your path
- Gallery of community creations

---

## Architecture Options

### A) WebSocket (Real-time)
```
┌─────────────┐     WebSocket     ┌─────────────┐
│   Client    │◄─────────────────►│   Server    │
│  (Browser)  │                   │  (Node.js)  │
└─────────────┘                   └──────┬──────┘
                                         │
                                  ┌──────┴──────┐
                                  │   Redis     │
                                  │  (Pub/Sub)  │
                                  └─────────────┘
```

### B) WebRTC (Peer-to-Peer)
```
┌─────────────┐                   ┌─────────────┐
│  Client A   │◄─────────────────►│  Client B   │
└──────┬──────┘      WebRTC       └──────┬──────┘
       │                                  │
       └──────────┐    ┌──────────────────┘
                  │    │
             ┌────┴────┴────┐
             │ Signaling    │
             │ Server       │
             └──────────────┘
```

### Recommendation
**Option A (WebSocket)** for simplicity. Use Socket.io for abstraction.

---

## Server Implementation

### Socket.io Setup
```typescript
// server/src/multiplayer/socketServer.ts
import { Server } from 'socket.io';
import { createServer } from 'http';

const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: process.env.CLIENT_URL,
    methods: ['GET', 'POST'],
  },
});

// Player state
type PlayerState = {
  id: string;
  position: [number, number, number];
  rotation: number;
  sentencePreview: string;  // First few words
  regionId: string;
  mood: string;
};

const players = new Map<string, PlayerState>();

io.on('connection', (socket) => {
  console.log(`Player connected: ${socket.id}`);

  // Initialize player
  const player: PlayerState = {
    id: socket.id,
    position: [0, 0, 0],
    rotation: 0,
    sentencePreview: '',
    regionId: 'threshold',
    mood: 'neutral',
  };
  players.set(socket.id, player);

  // Send current players to new player
  socket.emit('players:init', Array.from(players.values()));

  // Broadcast new player to others
  socket.broadcast.emit('player:joined', player);

  // Position updates
  socket.on('player:move', (data: { position: [number, number, number]; rotation: number }) => {
    const player = players.get(socket.id);
    if (player) {
      player.position = data.position;
      player.rotation = data.rotation;
      socket.broadcast.emit('player:moved', {
        id: socket.id,
        ...data,
      });
    }
  });

  // Sentence updates
  socket.on('sentence:update', (preview: string) => {
    const player = players.get(socket.id);
    if (player) {
      player.sentencePreview = preview;
      socket.broadcast.emit('player:sentence', {
        id: socket.id,
        preview,
      });
    }
  });

  // Canvas completion
  socket.on('canvas:complete', (data: { canvasId: string; imageUrl: string; sentence: string }) => {
    // Store in database
    saveCanvas(data);
    // Broadcast to all
    io.emit('canvas:new', {
      playerId: socket.id,
      ...data,
    });
  });

  // Disconnect
  socket.on('disconnect', () => {
    players.delete(socket.id);
    io.emit('player:left', socket.id);
  });
});
```

### Redis for Scaling
```typescript
// server/src/multiplayer/redis.ts
import { createClient } from 'redis';
import { createAdapter } from '@socket.io/redis-adapter';

const pubClient = createClient({ url: process.env.REDIS_URL });
const subClient = pubClient.duplicate();

async function setupRedis(io: Server) {
  await Promise.all([pubClient.connect(), subClient.connect()]);
  io.adapter(createAdapter(pubClient, subClient));
}
```

---

## Client Implementation

### Socket Hook
```typescript
// client/src/hooks/useMultiplayer.ts
import { io, Socket } from 'socket.io-client';
import { useEffect, useRef, useState } from 'react';

type OtherPlayer = {
  id: string;
  position: [number, number, number];
  rotation: number;
  sentencePreview: string;
};

export function useMultiplayer() {
  const socketRef = useRef<Socket | null>(null);
  const [otherPlayers, setOtherPlayers] = useState<Map<string, OtherPlayer>>(new Map());
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    const socket = io(import.meta.env.VITE_SERVER_URL);
    socketRef.current = socket;

    socket.on('connect', () => {
      setConnected(true);
    });

    socket.on('players:init', (players: OtherPlayer[]) => {
      const playerMap = new Map();
      players.forEach(p => playerMap.set(p.id, p));
      setOtherPlayers(playerMap);
    });

    socket.on('player:joined', (player: OtherPlayer) => {
      setOtherPlayers(prev => new Map(prev).set(player.id, player));
    });

    socket.on('player:moved', (data: { id: string; position: [number, number, number]; rotation: number }) => {
      setOtherPlayers(prev => {
        const updated = new Map(prev);
        const player = updated.get(data.id);
        if (player) {
          updated.set(data.id, { ...player, position: data.position, rotation: data.rotation });
        }
        return updated;
      });
    });

    socket.on('player:sentence', (data: { id: string; preview: string }) => {
      setOtherPlayers(prev => {
        const updated = new Map(prev);
        const player = updated.get(data.id);
        if (player) {
          updated.set(data.id, { ...player, sentencePreview: data.preview });
        }
        return updated;
      });
    });

    socket.on('player:left', (id: string) => {
      setOtherPlayers(prev => {
        const updated = new Map(prev);
        updated.delete(id);
        return updated;
      });
    });

    return () => {
      socket.disconnect();
    };
  }, []);

  const sendPosition = useCallback((position: [number, number, number], rotation: number) => {
    socketRef.current?.emit('player:move', { position, rotation });
  }, []);

  const sendSentenceUpdate = useCallback((preview: string) => {
    socketRef.current?.emit('sentence:update', preview);
  }, []);

  const sendCanvasComplete = useCallback((canvasId: string, imageUrl: string, sentence: string) => {
    socketRef.current?.emit('canvas:complete', { canvasId, imageUrl, sentence });
  }, []);

  return {
    connected,
    otherPlayers: Array.from(otherPlayers.values()),
    sendPosition,
    sendSentenceUpdate,
    sendCanvasComplete,
  };
}
```

### Position Sync
```tsx
// Throttle position updates
function usePositionSync() {
  const { sendPosition } = useMultiplayer();
  const playerPos = useWorldStore(s => s.playerPosition);
  const playerRot = useWorldStore(s => s.playerRotation);

  const throttledSend = useMemo(
    () => throttle((pos: [number, number, number], rot: number) => {
      sendPosition(pos, rot);
    }, 50), // 20 updates per second max
    [sendPosition]
  );

  useEffect(() => {
    throttledSend(playerPos, playerRot);
  }, [playerPos, playerRot, throttledSend]);
}
```

---

## Other Players Rendering

### Ghost Player Component
```tsx
function OtherPlayer({ player }: { player: OtherPlayer }) {
  const meshRef = useRef<Group>(null);
  const targetPosition = useRef(new Vector3(...player.position));

  // Smooth interpolation
  useFrame((state, delta) => {
    if (!meshRef.current) return;

    targetPosition.current.set(...player.position);
    meshRef.current.position.lerp(targetPosition.current, delta * 10);

    // Smooth rotation
    const targetRotation = player.rotation;
    meshRef.current.rotation.y = THREE.MathUtils.lerp(
      meshRef.current.rotation.y,
      targetRotation,
      delta * 10
    );
  });

  return (
    <group ref={meshRef}>
      {/* Ethereal avatar */}
      <mesh>
        <sphereGeometry args={[0.3, 16, 16]} />
        <meshStandardMaterial
          color="#ffffff"
          transparent
          opacity={0.4}
          emissive="#4299e1"
          emissiveIntensity={0.3}
        />
      </mesh>

      {/* Sentence preview above head */}
      {player.sentencePreview && (
        <Html position={[0, 1.5, 0]} center>
          <div className="bg-black/60 px-2 py-1 rounded text-white/60 text-xs max-w-32 truncate">
            {player.sentencePreview}...
          </div>
        </Html>
      )}

      {/* Subtle glow */}
      <pointLight intensity={0.2} distance={3} color="#4299e1" />
    </group>
  );
}
```

### Other Players Manager
```tsx
function OtherPlayersManager() {
  const { otherPlayers } = useMultiplayer();

  return (
    <group>
      {otherPlayers.map(player => (
        <OtherPlayer key={player.id} player={player} />
      ))}
    </group>
  );
}
```

---

## Shared Canvases

### Canvas Sync
```typescript
// When canvas is completed, save to shared database
async function saveSharedCanvas(data: {
  playerId: string;
  canvasId: string;
  imageUrl: string;
  sentence: string;
  position: [number, number, number];
}) {
  await db.collection('canvases').insertOne({
    ...data,
    createdAt: new Date(),
    likes: 0,
  });
}

// Load canvases for a region
async function getRegionCanvases(regionId: string, limit = 20) {
  return db.collection('canvases')
    .find({ regionId })
    .sort({ createdAt: -1 })
    .limit(limit)
    .toArray();
}
```

### Community Canvas Display
```tsx
function CommunityCanvases() {
  const regionId = useWorldStore(s => s.currentRegionId);
  const [canvases, setCanvases] = useState<SharedCanvas[]>([]);

  useEffect(() => {
    async function loadCanvases() {
      const response = await fetch(`${API_BASE}/canvases/${regionId}`);
      const data = await response.json();
      setCanvases(data);
    }

    loadCanvases();
  }, [regionId]);

  return (
    <group>
      {canvases.map(canvas => (
        <SharedCanvasFrame
          key={canvas.id}
          canvas={canvas}
        />
      ))}
    </group>
  );
}

function SharedCanvasFrame({ canvas }: { canvas: SharedCanvas }) {
  const texture = useTexture(canvas.imageUrl);

  return (
    <group position={canvas.position}>
      {/* Frame */}
      <mesh position={[0, 0, -0.05]}>
        <boxGeometry args={[3.2, 2.7, 0.1]} />
        <meshStandardMaterial color="#8b7355" />
      </mesh>

      {/* Image */}
      <mesh>
        <planeGeometry args={[3, 2.5]} />
        <meshStandardMaterial map={texture} />
      </mesh>

      {/* Author plaque */}
      <Html position={[0, -1.5, 0.1]}>
        <div className="bg-black/80 px-3 py-1 rounded text-center">
          <p className="font-serif text-white/80 text-sm italic">
            "{canvas.sentence}"
          </p>
          <p className="text-white/40 text-xs mt-1">
            by Player #{canvas.playerId.slice(-4)}
          </p>
        </div>
      </Html>
    </group>
  );
}
```

---

## Player Echoes (Asynchronous)

### Recording Path
```typescript
type PathEcho = {
  id: string;
  playerId: string;
  points: { position: [number, number, number]; timestamp: number }[];
  sentence: string;
  regionId: string;
};

// Client-side path recording
function usePathRecording() {
  const pathPoints = useRef<{ position: [number, number, number]; timestamp: number }[]>([]);
  const playerPos = useWorldStore(s => s.playerPosition);

  useFrame(() => {
    // Record position every second
    const now = Date.now();
    const lastPoint = pathPoints.current[pathPoints.current.length - 1];

    if (!lastPoint || now - lastPoint.timestamp > 1000) {
      pathPoints.current.push({
        position: [...playerPos] as [number, number, number],
        timestamp: now,
      });

      // Keep last 60 points (1 minute)
      if (pathPoints.current.length > 60) {
        pathPoints.current.shift();
      }
    }
  });

  const savePath = useCallback(async (sentence: string, regionId: string) => {
    await fetch(`${API_BASE}/paths`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        points: pathPoints.current,
        sentence,
        regionId,
      }),
    });
  }, []);

  return { savePath };
}
```

### Displaying Echoes
```tsx
function PathEchoDisplay({ echo }: { echo: PathEcho }) {
  const lineRef = useRef<Line2>(null);

  const points = useMemo(() => {
    return echo.points.map(p => new Vector3(...p.position));
  }, [echo.points]);

  return (
    <group>
      {/* Path line */}
      <Line
        points={points}
        color="#ffffff"
        lineWidth={1}
        transparent
        opacity={0.2}
        dashed
        dashSize={0.5}
        dashOffset={0}
      />

      {/* Ghost avatar at end */}
      <mesh position={points[points.length - 1]}>
        <sphereGeometry args={[0.2]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.1} />
      </mesh>
    </group>
  );
}
```

---

## Room System (Optional)

### For Smaller Groups
```typescript
// Server
const rooms = new Map<string, Set<string>>();

socket.on('room:join', (roomId: string) => {
  socket.join(roomId);

  if (!rooms.has(roomId)) {
    rooms.set(roomId, new Set());
  }
  rooms.get(roomId)!.add(socket.id);

  // Notify room
  socket.to(roomId).emit('player:joined', getPlayerState(socket.id));
});

socket.on('room:leave', (roomId: string) => {
  socket.leave(roomId);
  rooms.get(roomId)?.delete(socket.id);
  socket.to(roomId).emit('player:left', socket.id);
});
```

### Room UI
```tsx
function RoomSelector() {
  const [roomId, setRoomId] = useState('');
  const { joinRoom, leaveRoom, currentRoom } = useMultiplayer();

  return (
    <div className="space-y-4">
      {currentRoom ? (
        <div>
          <p className="text-white/60">In room: {currentRoom}</p>
          <button
            onClick={leaveRoom}
            className="text-red-400 text-sm"
          >
            Leave Room
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          <input
            type="text"
            value={roomId}
            onChange={(e) => setRoomId(e.target.value)}
            placeholder="Room code..."
            className="bg-black/50 text-white px-3 py-2 rounded"
          />
          <button
            onClick={() => joinRoom(roomId)}
            className="bg-white/10 text-white px-4 py-2 rounded"
          >
            Join Room
          </button>
        </div>
      )}
    </div>
  );
}
```

---

## Performance Considerations

### Update Frequency
```typescript
const MULTIPLAYER_CONFIG = {
  positionUpdateRate: 50,    // ms between position updates
  maxPlayers: 20,            // Limit visible players
  interpolationSpeed: 10,    // Smoothing factor
  cullingDistance: 100,      // Don't render far players
};
```

### Culling Far Players
```tsx
function OtherPlayersManager() {
  const { otherPlayers } = useMultiplayer();
  const playerPos = useWorldStore(s => s.playerPosition);

  const visiblePlayers = useMemo(() => {
    const myPos = new Vector3(...playerPos);

    return otherPlayers
      .filter(p => {
        const dist = myPos.distanceTo(new Vector3(...p.position));
        return dist < MULTIPLAYER_CONFIG.cullingDistance;
      })
      .slice(0, MULTIPLAYER_CONFIG.maxPlayers);
  }, [otherPlayers, playerPos]);

  return (
    <group>
      {visiblePlayers.map(player => (
        <OtherPlayer key={player.id} player={player} />
      ))}
    </group>
  );
}
```

---

## File Structure

```
server/src/
├── multiplayer/
│   ├── socketServer.ts      # Socket.io setup
│   ├── roomManager.ts       # Room logic
│   ├── playerState.ts       # Player state management
│   └── canvasSync.ts        # Canvas sharing

client/src/
├── hooks/
│   ├── useMultiplayer.ts    # Socket connection
│   ├── usePositionSync.ts   # Position broadcasting
│   └── usePathRecording.ts  # Echo recording
├── components3d/
│   ├── OtherPlayer.tsx      # Ghost avatar
│   ├── OtherPlayersManager.tsx
│   ├── CommunityCanvases.tsx
│   └── PathEchoDisplay.tsx
├── components/
│   └── RoomSelector.tsx     # Room UI
```

---

## Integration Points

- **07-PLAYER-CONTROLLER.md**: Position data to broadcast
- **04-SENTENCE-BUILDER.md**: Sentence preview to share
- **06-IMAGE-GENERATION.md**: Canvas completion triggers share
- **10-DEPLOYMENT.md**: WebSocket server scaling
